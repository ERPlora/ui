// A socket the tests drive by hand in place of the hub's `/ws/print`: what the channel sent, and the server's side.
import type { BrowserPrintSocket } from '../print-channel';

export class FakePrintSocket implements BrowserPrintSocket {
  sent: Record<string, unknown>[] = [];
  closed = false;
  /** `WebSocket`'s: 0 connecting, 1 open, 3 closed. */
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  constructor(readonly url: string) {}
  send(data: string): void {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close(): void {
    this.closed = true;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  receive(frame: Record<string, unknown> | string): void {
    this.onmessage?.({ data: typeof frame === 'string' ? frame : JSON.stringify(frame) });
  }
  drop(code = 1006): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  types(): unknown[] {
    return this.sent.map((frame) => frame.type);
  }
}
