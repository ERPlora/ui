/** An `XMLHttpRequest` the test drives: `headers()`, then `chunk()` for each piece that arrives, then `end()` or `drop()`. */
export class FakeXhr {
  static sent: FakeXhr[] = [];

  static readonly HEADERS_RECEIVED = 2;
  readyState = 0;
  status = 0;
  responseText = "";
  method = "";
  url = "";
  aborted = false;
  readonly requestHeaders: Record<string, string> = {};
  onreadystatechange: (() => void) | null = null;
  onprogress: (() => void) | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;

  open(method: string, url: string): void {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string): void {
    this.requestHeaders[name.toLowerCase()] = value;
  }
  send(): void {
    FakeXhr.sent.push(this);
  }
  abort(): void {
    if (this.aborted || this.readyState === 4) return;
    this.aborted = true;
    this.moveTo(4);
    this.onabort?.();
  }

  headers(status = 200): void {
    this.status = status;
    this.moveTo(2);
  }
  chunk(text: string): void {
    this.responseText += text;
    this.moveTo(3);
    this.onprogress?.();
  }
  /** Ends the answer; `rest` is what arrived with its end, which no `progress` announced. */
  end(rest = ""): void {
    this.responseText += rest;
    this.moveTo(4);
    this.onload?.();
  }
  drop(): void {
    this.moveTo(4);
    this.onerror?.();
  }

  private moveTo(state: number): void {
    this.readyState = state;
    this.onreadystatechange?.();
  }
}
