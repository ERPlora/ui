/**
 * The live stream read with `XMLHttpRequest`, for WebKit (Safari and every browser of an iPhone or an iPad): there the
 * reader of a `fetch` can keep the end of what arrived until more data comes, which on the live stream is the next
 * heartbeat, up to 15 s later. `XMLHttpRequest` hands everything over as it arrives.
 */
import type { StreamTransport } from "./stream-state";

/** `responseText` keeps the whole stream while it is open. Above what an opening can bring (50 subscriptions of at most
 *  256 KB each), so a stream just opened never reaches it. */
const MAX_BYTES = 16 * 1024 * 1024;

/** Whether `fetch` holds back the end of a stream in this browser. No feature tells it: only the engine does. */
export function fetchHoldsStreams({ vendor }: Pick<Navigator, "vendor">): boolean {
  return vendor === "Apple Computer, Inc.";
}

/** The body of `xhr` as a stream, each piece as it arrives; `fail` breaks it. */
function streamBody(xhr: XMLHttpRequest) {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let read = 0;
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
  const deliver = (): void => {
    const text = xhr.responseText;
    if (text.length > read) controller.enqueue(encoder.encode(text.slice(read)));
    read = text.length;
  };
  xhr.onprogress = deliver;
  xhr.onload = () => {
    deliver();
    controller.close();
  };
  return { body, fail: (error: unknown) => controller.error(error) };
}

/** `fetch` for a `GET` whose answer is a stream of text: resolves with the headers, and an HTTP error with its body. */
export function openXhrStream(url: string, init: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let fail: (error: unknown) => void = reject;
    xhr.onreadystatechange = () => {
      if (xhr.readyState !== XMLHttpRequest.HEADERS_RECEIVED) return;
      const { status } = xhr;
      if (status < 200 || status > 299) {
        xhr.onload = () => resolve(new Response(xhr.responseText, { status }));
        return;
      }
      const stream = streamBody(xhr);
      fail = stream.fail;
      resolve(new Response(stream.body, { status }));
    };
    xhr.onerror = () => fail(new TypeError("The connection was lost"));
    xhr.onabort = () => fail(new DOMException("The request was aborted", "AbortError"));
    xhr.open("GET", url);
    new Headers(init.headers).forEach((value, name) => xhr.setRequestHeader(name, value));
    init.signal?.addEventListener("abort", () => xhr.abort());
    xhr.send();
  });
}

export const XHR_TRANSPORT: StreamTransport = { open: openXhrStream, maxBytes: MAX_BYTES };
