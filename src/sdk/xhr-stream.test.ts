import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeXhr } from "./__tests__/fake-xhr";
import { fetchHoldsStreams, openXhrStream } from "./xhr-stream";

const decoder = new TextDecoder();

beforeEach(() => {
  FakeXhr.sent = [];
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function open(init: RequestInit = {}) {
  const controller = new AbortController();
  const answer = openXhrStream("/api/live?s=abc", { method: "GET", signal: controller.signal, ...init });
  return { answer, controller, xhr: FakeXhr.sent[0] };
}

async function openedStream() {
  const { answer, controller, xhr } = open();
  xhr.headers();
  const reader = (await answer).body!.getReader();
  const text = async () => decoder.decode((await reader.read()).value);
  return { controller, xhr, reader, text };
}

describe("openXhrStream", () => {
  it("asks for the address with the headers it is given", () => {
    const { xhr } = open({ headers: { Accept: "text/event-stream", "X-Device-Id": "dev-1" } });
    expect([xhr.method, xhr.url]).toEqual(["GET", "/api/live?s=abc"]);
    expect(xhr.requestHeaders).toEqual({ accept: "text/event-stream", "x-device-id": "dev-1" });
  });

  it("answers as soon as the headers arrive and gives each piece once, as it arrives", async () => {
    const { xhr, text } = await openedStream();
    xhr.chunk("event: hello\n");
    expect(await text()).toBe("event: hello\n");
    xhr.chunk("data: 12 € ñ\n\n");
    expect(await text()).toBe("data: 12 € ñ\n\n");
  });

  it("gives what arrived with the end before closing", async () => {
    const { xhr, reader, text } = await openedStream();
    xhr.chunk("a");
    xhr.end("b");
    expect(await text()).toBe("a");
    expect(await text()).toBe("b");
    expect((await reader.read()).done).toBe(true);
  });

  it("answers an HTTP error with its status and its whole body", async () => {
    const { answer, xhr } = open();
    xhr.headers(403);
    xhr.chunk('{"error":');
    xhr.end('{"code":"base.denied"}}');
    const res = await answer;
    expect([res.ok, res.status]).toEqual([false, 403]);
    expect(await res.text()).toBe('{"error":{"code":"base.denied"}}');
  });

  it("rejects when the request does not reach the server", async () => {
    const { answer, xhr } = open();
    xhr.drop();
    await expect(answer).rejects.toBeInstanceOf(TypeError);
  });

  it("breaks the reading when the connection drops half-way", async () => {
    const { xhr, reader } = await openedStream();
    xhr.drop();
    await expect(reader.read()).rejects.toBeInstanceOf(TypeError);
  });

  it("ends the request when the signal is aborted, before and after the headers", async () => {
    const waiting = open();
    waiting.controller.abort();
    await expect(waiting.answer).rejects.toMatchObject({ name: "AbortError" });
    expect(waiting.xhr.aborted).toBe(true);

    FakeXhr.sent = [];
    const { controller, xhr, reader } = await openedStream();
    controller.abort();
    await expect(reader.read()).rejects.toMatchObject({ name: "AbortError" });
    expect(xhr.aborted).toBe(true);
  });
});

describe("fetchHoldsStreams", () => {
  it.each([
    ["Safari, and every browser of an iPhone", "Apple Computer, Inc.", true],
    ["Chrome", "Google Inc.", false],
    ["Firefox", "", false],
  ])("%s", (_browser, vendor, holds) => {
    expect(fetchHoldsStreams({ vendor })).toBe(holds);
  });
});
