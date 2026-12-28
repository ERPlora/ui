/**
 * The open request of the live stream: `GET <liveUrl>?s=<subscriptions>` read as a `ReadableStream` (with
 * `fetch`, or the `transport` of a browser whose `fetch` holds data back), each frame routed to its subscriptions, and
 * what ends it (`bye`, a network or HTTP error, the end of the body or 45 s without frames), after which the next
 * attempt waits a backoff from the last `retry:`. A stream past the `maxBytes` of its transport is opened again at once.
 *
 * While it stays open, a change of the subscriptions goes to it as `POST <liveUrl>` `{token, add, remove}` (the token
 * its `hello` gave), one at a time: the server runs only what was added and the rest keep going. A change that does
 * not get through opens the stream again with every subscription.
 */
import { backoffDelay } from "./backoff";
import { type ApiError, LIVE_ERROR_STATUS, parseErrorEnvelope } from "./errors";
import { createSseParser, type SseFrame } from "./sse-parser";
import { cancel, disconnect, setStatus, type Connection, type StreamState } from "./stream-state";
import { encodeSubscriptions, limitWarnings } from "./subscriptions";

export const WATCHDOG_MS = 45000;

type EventFrame = Extract<SseFrame, { type: "event" }>;
type Payload = Record<string, unknown>;

function parseJson(data: string): Payload | undefined {
  try {
    const value: unknown = JSON.parse(data);
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? (value as Payload)
      : undefined;
  } catch {
    return undefined;
  }
}

function scheduleReconnect(s: StreamState): void {
  if (s.closed || s.paused) return;
  if (s.registry.active().length === 0) {
    setStatus(s, "idle");
    return;
  }
  setStatus(s, "reconnecting");
  cancel(s, "backoff");
  s.timers.backoff = s.opts.setTimeout(() => {
    s.timers.backoff = undefined;
    connect(s);
  }, backoffDelay(s.attempt++, s.retryMs, s.random));
}

function fail(s: StreamState, conn: Connection, error?: ApiError): void {
  if (conn !== s.current) return;
  disconnect(s);
  if (error && leaving(s, error)) return;
  if (error) s.registry.broadcast({ type: "error", error });
  scheduleReconnect(s);
}

/** Whether the page leaves because of `error`; then the stream stops for good, and no subscription hears the error:
 *  a list would show it, in the host's words, only while the page goes. */
function leaving(s: StreamState, error: ApiError): boolean {
  if (!s.opts.onError) return false;
  let leaves = false;
  try {
    leaves = s.opts.onError(error);
  } catch (err) {
    s.logger.error("live: the error hook failed", err);
  }
  if (!leaves) return false;
  s.left = true;
  cancel(s, "debounce");
  cancel(s, "backoff");
  disconnect(s);
  setStatus(s, "closed");
  return true;
}

function checkWatchdog(s: StreamState): void {
  s.timers.watchdog = undefined;
  if (!s.current) return;
  const idle = s.opts.now() - s.lastActivity;
  if (idle >= WATCHDOG_MS) {
    s.logger.warn(`live: no frame for ${WATCHDOG_MS / 1000} s, reconnecting`);
    fail(s, s.current);
  } else {
    s.timers.watchdog = s.opts.setTimeout(() => checkWatchdog(s), WATCHDOG_MS - idle);
  }
}

function deliverResult(s: StreamState, payload: Payload, id: string | undefined): void {
  if (!id) return;
  const rev = payload.rev as number;
  if (s.opts.onResult) {
    try {
      s.opts.onResult(id, rev);
    } catch (err) {
      s.logger.error("live: the result hook failed", err);
    }
  }
  s.registry.emitTo(id, { type: "result", data: payload.data, rev });
}

function deliverError(s: StreamState, payload: Payload, id: string | undefined): void {
  const error = parseErrorEnvelope(LIVE_ERROR_STATUS, payload);
  // The stream let it go (permission withdrawn, app off): the next change asks for it again, if it is still followed,
  // as whoever follows it anew does, and the shell when the session changes (`askDropped`).
  if (payload.dropped === true && id) s.current?.subs.delete(id);
  if (leaving(s, error)) return;
  if (payload.id === undefined) s.registry.broadcast({ type: "error", error });
  else if (id) s.registry.emitTo(id, { type: "error", error });
}

function onEvent(s: StreamState, conn: Connection, { event, data }: EventFrame): void {
  if (event === "heartbeat") return;
  if (event === "bye") {
    fail(s, conn);
    return;
  }
  if (event !== "hello" && event !== "result" && event !== "error") return;
  const payload = parseJson(data);
  if (!payload || (event === "result" && typeof payload.rev !== "number")) {
    s.logger.error(`live: malformed "${event}" frame`, data);
    return;
  }
  if (event === "hello") {
    s.attempt = 0;
    conn.live = true;
    conn.token = typeof payload.token === "string" ? payload.token : undefined;
    setStatus(s, "live");
    sendChanges(s);
    return;
  }
  const id = typeof payload.id === "string" ? payload.id : undefined;
  if (event === "result") deliverResult(s, payload, id);
  else deliverError(s, payload, id);
}

function onFrame(s: StreamState, conn: Connection, frame: SseFrame): void {
  if (conn !== s.current) return;
  if (frame.type === "retry") {
    if (frame.ms > 0) s.retryMs = frame.ms;
    return;
  }
  onEvent(s, conn, frame);
}

async function run(s: StreamState, conn: Connection, url: string): Promise<void> {
  const { open, maxBytes } = s.opts.transport ?? { open: s.opts.fetchImpl, maxBytes: Infinity };
  try {
    const res = await open(url, {
      method: "GET",
      headers: s.opts.headers.liveHeaders(),
      signal: conn.controller.signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (conn !== s.current) return;
    if (!res.ok || !res.body) {
      const body = await res.text().catch(() => undefined);
      fail(s, conn, parseErrorEnvelope(res.status, body));
      return;
    }
    const parser = createSseParser((frame) => onFrame(s, conn, frame));
    const reader = res.body.getReader();
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (conn !== s.current) return;
      if (done) break;
      s.lastActivity = s.opts.now();
      parser.push(value);
      received += value.byteLength;
      if (received > maxBytes && conn === s.current) {
        connect(s);
        return;
      }
    }
    parser.flush();
    fail(s, conn);
  } catch (err) {
    if (conn !== s.current) return;
    s.logger.warn("live: connection lost", err);
    fail(s, conn);
  }
}

/** Sends to the open stream how its subscriptions changed, once it said `hello` and no other change is on its way. */
export function sendChanges(s: StreamState): void {
  const conn = s.current;
  if (!conn?.live || conn.posting) return;
  const list = s.registry.active();
  const active = new Set(list.map((sub) => sub.id));
  // A subscription the stream already has, sent again, is run again by the server and answered even unchanged.
  const add = list.filter((sub) => !conn.subs.has(sub.id) || s.rerun.has(sub.id));
  const remove = [...conn.subs].filter((id) => !active.has(id));
  s.rerun.clear();
  if (add.length === 0 && remove.length === 0) return;
  if (!conn.token) {
    connect(s);
    return;
  }
  conn.subs = active;
  conn.posting = true;
  conn.seq += 1;
  void postChange(s, conn, JSON.stringify({ token: conn.token, seq: conn.seq, add, remove }));
}

async function postChange(s: StreamState, conn: Connection, body: string): Promise<void> {
  let delivered = false;
  try {
    const res = await s.opts.fetchImpl(s.opts.liveUrl, {
      method: "POST",
      headers: { ...s.opts.headers.apiHeaders("POST"), "Content-Type": "application/json" },
      body,
      cache: "no-store",
      credentials: "same-origin",
    });
    delivered = res.ok;
    if (!delivered) s.logger.warn(`live: the server refused a change of the subscriptions (${res.status})`);
  } catch (err) {
    s.logger.warn("live: a change of the subscriptions did not reach the server", err);
  }
  if (conn !== s.current) return;
  conn.posting = false;
  if (delivered) sendChanges(s);
  else connect(s);
}

/** Opens the stream with the active subscriptions, replacing the open one; none → `idle`. */
export function connect(s: StreamState): void {
  disconnect(s);
  if (s.left) return;
  const list = s.registry.active();
  if (list.length === 0) {
    setStatus(s, "idle");
    return;
  }
  // Opening the stream runs every subscription.
  s.rerun.clear();
  const query = encodeSubscriptions(list);
  if (query !== s.warnedQuery) {
    s.warnedQuery = query;
    for (const warning of limitWarnings(list.length, query)) s.logger.warn(warning);
  }
  const conn: Connection = {
    controller: new AbortController(),
    subs: new Set(list.map((sub) => sub.id)),
    live: false,
    posting: false,
    seq: 0,
  };
  s.current = conn;
  setStatus(s, s.status === "reconnecting" ? "reconnecting" : "connecting");
  s.lastActivity = s.opts.now();
  s.timers.watchdog = s.opts.setTimeout(() => checkWatchdog(s), WATCHDOG_MS);
  const separator = s.opts.liveUrl.includes("?") ? "&" : "?";
  void run(s, conn, `${s.opts.liveUrl}${separator}s=${query}`);
}
