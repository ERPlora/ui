// The device's end of the Hub's `/ws/print`, whose protocol is the server's (`base/ws_print.py`): it says hello with
// its device and printers, claims each function the hub says it prints, hands each job to `print`, confirms it or
// reports the device's error, beats as often as the hub says, claims again on `wake` and reconnects after a drop, from
// 1 s doubling up to 30 s. It never reconnects into a refusal: a close in 4400–4499 (session ended, device not set up,
// printing off…) or a beat that says the device prints for nothing stops it for good.
import { backoffDelay } from './backoff';
import { deliveryOf, errorText, jobOf, type PrintJob } from './print-job';

/** The part of a WebSocket the channel uses; the browser's `WebSocket` fits it. */
export interface PrintSocket {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

/** A `PrintSocket` that also says whether it is still open, as the browser's `WebSocket` does: 1 is open. */
export interface BrowserPrintSocket extends PrintSocket {
  readonly readyState: number;
}

export function openBrowserPrintSocket(url: string): BrowserPrintSocket {
  return new WebSocket(url) as unknown as BrowserPrintSocket;
}

/** What happened, as facts: the host decides what a person reads and what goes to the log. */
export type PrintChannelEvent =
  | { kind: 'connected'; roles: string[] }
  | { kind: 'refused'; code: string; message: string }
  | { kind: 'print_failed'; jobId: string; role: string; message: string }
  | { kind: 'stopped'; code: string };

export interface PrintChannelOptions {
  /** `ws(s)://<hub>/ws/print`. */
  url: string;
  /** The device's own id: the `X-Device-Id` its registration was made with. */
  deviceId: string;
  /** The printers of its registration (their ids in the hub), said at hello. */
  printers: readonly string[];
  /** Turns a job into paper: resolves once it came out, rejects with the device's error when it did not. */
  print(job: PrintJob): Promise<void>;
  /** Opens the socket; the browser's `WebSocket` by default. */
  openSocket?(url: string): PrintSocket;
  onEvent?(event: PrintChannelEvent): void;
  /** The reconnection wait's jitter (tests pass `() => 0`). */
  random?: () => number;
}

export interface PrintChannel {
  start(): void;
  stop(): void;
  /** `true` while it means to be connected (it may be between reconnects). */
  running(): boolean;
}

/** The first wait before reconnecting; it doubles up to `backoff.ts`'s cap (30 s). */
export const RECONNECT_BASE_MS = 1_000;
/** The beat until the hub says otherwise (it does, in `ready`). */
const DEFAULT_HEARTBEAT_SECONDS = 30;
/** The device prints for nothing any more: retired, or its printers switched off. */
const NOTHING_TO_PRINT = 'print.host_not_registered';

/** Closes no retry fixes (4000 + the refusal's HTTP status): a 4xx is a fact about this device, session or hub. */
const isFatalClose = (code: number) => code >= 4400 && code < 4500;

/** A frame the channel sent that the hub answers, in order. */
type Asked = { type: 'hello' } | { type: 'claim'; role: string } | { type: 'done' } | { type: 'failed' } | { type: 'beat' };

export function createPrintChannel(options: PrintChannelOptions): PrintChannel {
  const random = options.random ?? Math.random;
  const openSocket = options.openSocket ?? ((url: string) => new WebSocket(url) as unknown as PrintSocket);
  const tell = (event: PrintChannelEvent) => options.onEvent?.(event);

  let socket: PrintSocket | null = null;
  let wanted = false;
  let attempt = 0;
  let beat: ReturnType<typeof setTimeout> | null = null;
  let reconnect: ReturnType<typeof setTimeout> | null = null;
  /** The frames sent and not answered yet, oldest first (the hub answers in order; `wake` answers nothing). */
  let asked: Asked[] = [];
  /** Functions with a claim or a print in flight: a `wake` meanwhile claims nothing, the claim after the job does. */
  const busy = new Set<string>();
  /** Functions woken while busy: claimed again if their claim turns out to have been refused. */
  const woken = new Set<string>();
  /**
   * Printed, and the hub has not acknowledged it yet: confirmed again after the next `ready`, since a lost confirmation
   * would print the ticket twice (`done` is idempotent by `jobId` on the hub).
   */
  const unconfirmed = new Set<string>();

  function send(frame: Record<string, unknown>, ask?: Asked): void {
    if (!socket) return;
    try {
      socket.send(JSON.stringify(frame));
    } catch {
      // A socket that just died: its close reconnects, and an unconfirmed job is already remembered.
      return;
    }
    if (ask) asked.push(ask);
  }

  function claim(role: string): void {
    if (busy.has(role)) return;
    busy.add(role);
    woken.delete(role);
    send({ type: 'claim', role }, { type: 'claim', role });
  }

  /**
   * A named answer: drops the frame it answers and every one before it, which errors answered (the hub answers in
   * order). A claim among those was refused: its function is free, and claimed again if it was woken meanwhile.
   */
  function answer(answers: (ask: Asked) => boolean): void {
    const at = asked.findIndex(answers);
    if (at < 0) return;
    const refused = asked.splice(0, at + 1).slice(0, at);
    for (const ask of refused) {
      if (ask.type !== 'claim') continue;
      busy.delete(ask.role);
      if (woken.has(ask.role)) claim(ask.role);
    }
  }

  function stopBeat(): void {
    if (beat !== null) clearTimeout(beat);
    beat = null;
  }

  function scheduleBeat(seconds: number): void {
    stopBeat();
    beat = setTimeout(() => {
      beat = null;
      send({ type: 'beat' }, { type: 'beat' });
      scheduleBeat(seconds);
    }, Math.max(1, seconds) * 1000);
  }

  function teardown(): void {
    stopBeat();
    const dying = socket;
    socket = null;
    asked = [];
    busy.clear();
    woken.clear();
    try {
      dying?.close();
    } catch {
      // already gone
    }
  }

  function stopForGood(code: string): void {
    wanted = false;
    if (reconnect !== null) clearTimeout(reconnect);
    reconnect = null;
    teardown();
    tell({ kind: 'stopped', code });
  }

  function scheduleReconnect(): void {
    if (!wanted || reconnect !== null) return;
    const wait = backoffDelay(attempt, RECONNECT_BASE_MS, random);
    attempt += 1;
    reconnect = setTimeout(() => {
      reconnect = null;
      connect();
    }, wait);
  }

  async function handle(job: PrintJob, on: PrintSocket): Promise<void> {
    busy.add(job.role);
    try {
      await options.print(job);
    } catch (error) {
      const message = errorText(error);
      tell({ kind: 'print_failed', jobId: job.jobId, role: job.role, message });
      if (socket !== on) return;
      busy.delete(job.role);
      send({ type: 'failed', jobId: job.jobId, error: message, delivery: deliveryOf(error) }, { type: 'failed' });
      // Not claimed again until the next wake or reconnect: a printer out of paper would otherwise spin
      // claim → fail → claim and burn the job's five hand-outs in a moment.
      return;
    }
    // The paper is out: from here what matters is that the hub hears it, or the lease runs out and it prints again.
    unconfirmed.add(job.jobId);
    if (socket !== on) return;
    send({ type: 'done', jobId: job.jobId }, { type: 'done' });
    busy.delete(job.role);
    // There may be more behind it: keep pulling until the hub answers idle.
    claim(job.role);
  }

  function onFrame(raw: unknown, on: PrintSocket): void {
    let frame: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(String(raw));
      if (parsed === null || typeof parsed !== 'object') return;
      frame = parsed as Record<string, unknown>;
    } catch {
      return; // not our protocol: a working socket is not torn down for it
    }
    const type = String(frame.type ?? '');
    const role = String(frame.role ?? '');
    switch (type) {
      case 'wake':
        if (busy.has(role)) woken.add(role);
        else claim(role);
        break;
      case 'ready': {
        answer((ask) => ask.type === 'hello');
        attempt = 0;
        const roles = Array.isArray(frame.roles) ? frame.roles.map(String) : [];
        scheduleBeat(Number(frame.heartbeatSeconds) || DEFAULT_HEARTBEAT_SECONDS);
        tell({ kind: 'connected', roles });
        // The debt first: a reconnect that claimed first could be handed the very ticket it is about to confirm.
        for (const jobId of unconfirmed) send({ type: 'done', jobId }, { type: 'done' });
        for (const role of roles) claim(role);
        break;
      }
      case 'job':
        answer((ask) => ask.type === 'claim' && ask.role === role);
        woken.delete(role);
        void handle(jobOf(frame), on);
        break;
      case 'idle':
        answer((ask) => ask.type === 'claim' && ask.role === role);
        busy.delete(role);
        woken.delete(role);
        break;
      case 'ack':
        answer((ask) => ask.type === 'done' || ask.type === 'failed');
        unconfirmed.delete(String(frame.jobId ?? ''));
        break;
      case 'beat':
        answer((ask) => ask.type === 'beat');
        if (Number(frame.refreshed) === 0) stopForGood(NOTHING_TO_PRINT);
        break;
      case 'error':
        tell({ kind: 'refused', code: String(frame.code ?? ''), message: String(frame.message ?? '') });
        // A fatal refusal closes the socket right after this frame; the close decides. Whether it answered a claim
        // shows at the next named answer: with a claim in flight, a beat brings one.
        if (asked.some((ask) => ask.type === 'claim') && asked.at(-1)?.type !== 'beat') send({ type: 'beat' }, { type: 'beat' });
        break;
    }
  }

  function connect(): void {
    if (!wanted || socket) return;
    const ws = openSocket(options.url);
    socket = ws;
    ws.onopen = () => send({ type: 'hello', deviceId: options.deviceId, printers: [...options.printers] }, { type: 'hello' });
    ws.onmessage = (event) => {
      if (socket === ws) onFrame(event.data, ws);
    };
    ws.onclose = (event) => {
      if (socket !== ws) return;
      teardown();
      if (isFatalClose(event.code)) {
        stopForGood(String(event.code));
        return;
      }
      scheduleReconnect();
    };
    // A close always follows an error: one path reconnects.
    ws.onerror = () => {};
  }

  return {
    start() {
      if (wanted) return;
      wanted = true;
      attempt = 0;
      connect();
    },
    stop() {
      wanted = false;
      if (reconnect !== null) clearTimeout(reconnect);
      reconnect = null;
      teardown();
    },
    running: () => wanted,
  };
}
