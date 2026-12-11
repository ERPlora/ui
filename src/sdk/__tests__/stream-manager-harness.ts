/**
 * Harness of the stream manager's tests: a fake clock and a fake network injected through its options
 * (nothing global to restore), SSE frame builders and a ready-made manager.
 */
import { vi } from "vitest";
import { createStreamManager, type StreamStatus, type SubEvent } from "../stream-manager";
import type { StreamManagerOptions } from "../stream-state";
import { decodeSubs, FakeClock, type WireSub } from "./live-harness";

const enc = new TextEncoder();
export const LIVE_HEADERS = { Accept: "text/event-stream", "X-Device-Id": "dev-1", "X-Client-Instance": "tab-1" };
export const API_HEADERS = { Accept: "application/json", "X-Device-Id": "dev-1", "X-CSRFToken": "tok" };
export const TOKEN = "0123456789abcdef0123456789abcdef";

export async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
}

type Behaviour =
  | { kind: "stream"; ignoreAbort?: boolean }
  | { kind: "reject"; error: Error }
  | { kind: "status"; status: number; body: string };

/** What a change of the subscriptions (`POST <liveUrl>`) gets: an HTTP status, a network failure, or an answer the
 * test gives later with `release()`. */
type PostBehaviour = { kind: "status"; status: number } | { kind: "reject"; error: Error } | { kind: "held" };

interface Post {
  url: string;
  init: RequestInit;
  body: { token: string; seq: number; add: WireSub[]; remove: string[] };
  /** Answers a held change with `status`. */
  release(status?: number): void;
}

interface Call {
  url: string;
  init: RequestInit;
  subs: WireSub[];
  push(text: string): void;
  end(): void;
  aborted(): boolean;
}

function fakePost(posts: Post[], postQueue: PostBehaviour[], url: string, init: RequestInit): Promise<Response> {
  const behaviour = postQueue.shift() ?? { kind: "status", status: 202 };
  let release: (status?: number) => void = () => {};
  const answer = new Promise<Response>((resolve) => {
    release = (status = 202) => resolve(new Response(null, { status }));
  });
  posts.push({ url, init, body: JSON.parse(init.body as string) as Post["body"], release });
  if (behaviour.kind === "reject") return Promise.reject(behaviour.error);
  if (behaviour.kind === "status") release(behaviour.status);
  return answer;
}

function createFakeFetch() {
  const calls: Call[] = [];
  const queue: Behaviour[] = [];
  const posts: Post[] = [];
  const postQueue: PostBehaviour[] = [];
  const fetchImpl = (url: string, init: RequestInit): Promise<Response> => {
    if (init.method === "POST") return fakePost(posts, postQueue, url, init);
    const behaviour = queue.shift() ?? { kind: "stream" };
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
    const signal = init.signal as AbortSignal;
    if (!(behaviour.kind === "stream" && behaviour.ignoreAbort)) {
      signal.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
    }
    calls.push({
      url,
      init,
      subs: decodeSubs(url),
      push: (text) => controller.enqueue(enc.encode(text)),
      end: () => controller.close(),
      aborted: () => signal.aborted,
    });
    if (behaviour.kind === "reject") return Promise.reject(behaviour.error);
    if (behaviour.kind === "status") return Promise.resolve(new Response(behaviour.body, { status: behaviour.status }));
    return Promise.resolve(new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } }));
  };
  return { calls, queue, posts, postQueue, fetchImpl };
}

/** Options of a stream on the fake clock and the fake network, with a logger to assert on. */
export function fakeOptions(overrides: Partial<StreamManagerOptions> = {}) {
  const clock = new FakeClock();
  const net = createFakeFetch();
  const logger = { warn: vi.fn(), error: vi.fn() };
  const options: StreamManagerOptions = {
    fetchImpl: net.fetchImpl,
    headers: { liveHeaders: () => ({ ...LIVE_HEADERS }), apiHeaders: () => ({ ...API_HEADERS }) },
    liveUrl: "/api/live",
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    logger,
    random: () => 0,
    ...overrides,
  };
  return { clock, net, logger, options };
}

export function setup(overrides: Partial<StreamManagerOptions> = {}) {
  const { clock, net, logger, options } = fakeOptions(overrides);
  const manager = createStreamManager(options);
  const statuses: StreamStatus[] = [];
  manager.onStatus((s) => statuses.push(s));
  return { clock, net, logger, manager, statuses };
}

export function recorder() {
  const events: SubEvent[] = [];
  return {
    events,
    fn: (e: SubEvent) => void events.push(e),
    results: () => events.filter((e) => e.type === "result"),
    errors: () => events.flatMap((e) => (e.type === "error" ? [e.error] : [])),
  };
}

export const HELLO = `event: hello\ndata: {"stream":"0192-stream","token":"${TOKEN}"}\n\n`;
export const BYE = "event: bye\ndata: {}\n\n";
export const HEARTBEAT = "event: heartbeat\ndata: {}\n\n";
export const result = (id: string, data: unknown, rev: number) =>
  `event: result\ndata: ${JSON.stringify({ id, data, rev })}\n\n`;
export const errorFrame = (id: string | undefined, code: string) =>
  `event: error\ndata: ${JSON.stringify({ ...(id ? { id } : {}), error: { code, message: `msg ${code}` } })}\n\n`;
export const idOf = (call: Call, op: string) => call.subs.find((s) => s.op === op)?.id ?? "missing";

/** Advances the clock in 15 s steps, sending a heartbeat after each one, as the server does. */
export async function keepAlive(h: ReturnType<typeof setup>, call: Call, steps: number): Promise<void> {
  for (let i = 0; i < steps; i++) {
    await h.clock.advance(15000);
    call.push(HEARTBEAT);
  }
}

export async function goLive(h: ReturnType<typeof setup>): Promise<Call> {
  await h.clock.advance(150);
  const call = h.net.calls.at(-1) as Call;
  call.push(HELLO);
  await settle();
  return call;
}
