import { describe, expect, it } from "vitest";
import {
  API_HEADERS,
  HELLO,
  TOKEN,
  goLive,
  idOf,
  recorder,
  result,
  settle,
  setup,
} from "./__tests__/stream-manager-harness";

/** The refusal of a subscription the stream lets go: a permission withdrawn, an app turned off. */
const droppedFrame = (id: string): string =>
  `event: error\ndata: ${JSON.stringify({ id, error: { code: "permission_denied", message: "no" }, dropped: true })}\n\n`;

describe("createStreamManager: changing the subscriptions of the open stream", () => {
  it("sends one added subscription alone to the open stream, with its token, and opens no other", async () => {
    const h = setup();
    h.manager.subscribe("demo.item.list", {}, () => {});
    const call = await goLive(h);

    h.manager.subscribe("demo.item.stats", { day: 1 }, () => {});
    await h.clock.advance(150);

    expect(h.net.calls).toHaveLength(1);
    expect(call.aborted()).toBe(false);
    expect(h.net.posts.map((post) => post.body)).toEqual([
      {
        token: TOKEN,
        seq: 1,
        add: [{ id: expect.stringMatching(/^[0-9a-f]{8}$/), op: "demo.item.stats", params: { day: 1 } }],
        remove: [],
      },
    ]);
    expect(h.manager.status()).toBe("live");
  });

  it("posts the change as JSON to the live URL with the API headers, CSRF included", async () => {
    const h = setup();
    h.manager.subscribe("demo.item.list", {}, () => {});
    await goLive(h);

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);

    const [post] = h.net.posts;
    expect(post.url).toBe("/api/live");
    expect(post.init.method).toBe("POST");
    expect(post.init.headers).toEqual({ ...API_HEADERS, "Content-Type": "application/json" });
    expect(post.init.credentials).toBe("same-origin");
  });

  it("changing the params of one subscription removes the old and adds the new, and the others hear nothing", async () => {
    const h = setup();
    const other = recorder();
    h.manager.subscribe("demo.item.stats", {}, other.fn);
    const unsubscribeOld = h.manager.subscribe("demo.item.list", { category: "a" }, () => {});
    const call = await goLive(h);
    call.push(result(idOf(call, "demo.item.stats"), { total: 1 }, 1));
    await settle();
    const before = other.events.length;

    h.manager.subscribe("demo.item.list", { category: "b" }, () => {});
    unsubscribeOld();
    await h.clock.advance(150);

    expect(h.net.calls).toHaveLength(1);
    expect(h.net.posts.map((post) => post.body)).toEqual([
      {
        token: TOKEN,
        seq: 1,
        add: [{ id: expect.any(String), op: "demo.item.list", params: { category: "b" } }],
        remove: [unsubscribeOld.id],
      },
    ]);
    expect(other.events.slice(before)).toEqual([]);
  });

  it("sends what changed while the stream was opening once it says hello", async () => {
    const h = setup();
    h.manager.subscribe("demo.item.list", {}, () => {});
    await h.clock.advance(150);
    const call = h.net.calls[0];

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);
    expect(h.net.calls).toHaveLength(1);
    expect(h.net.posts).toEqual([]);

    call.push(HELLO);
    await settle();

    expect(h.net.calls).toHaveLength(1);
    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.stats"]]);
  });

  it("sends one change at a time: what changes meanwhile goes once the first is answered", async () => {
    const h = setup();
    h.net.postQueue.push({ kind: "held" });
    h.manager.subscribe("demo.item.list", {}, () => {});
    await goLive(h);

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);
    h.manager.subscribe("demo.item.detail", { id: 1 }, () => {});
    await h.clock.advance(150);
    expect(h.net.posts).toHaveLength(1);

    h.net.posts[0].release();
    await settle();

    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.stats"], ["demo.item.detail"]]);
    expect(h.net.posts.map((post) => post.body.seq)).toEqual([1, 2]);
    expect(h.net.calls).toHaveLength(1);
  });

  it("opens the stream again with every subscription when the server refuses a change", async () => {
    const h = setup();
    h.net.postQueue.push({ kind: "status", status: 400 });
    h.manager.subscribe("demo.item.list", {}, () => {});
    const first = await goLive(h);

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);
    await settle();

    expect(first.aborted()).toBe(true);
    expect(h.net.calls).toHaveLength(2);
    expect(h.net.calls[1].subs.map((sub) => sub.op)).toEqual(["demo.item.list", "demo.item.stats"]);
  });

  it("opens the stream again with every subscription when a change does not reach the server", async () => {
    const h = setup();
    h.net.postQueue.push({ kind: "reject", error: new TypeError("Failed to fetch") });
    h.manager.subscribe("demo.item.list", {}, () => {});
    await goLive(h);

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);
    await settle();

    expect(h.net.calls).toHaveLength(2);
    expect(h.net.calls[1].subs.map((sub) => sub.op)).toEqual(["demo.item.list", "demo.item.stats"]);
    expect(h.logger.warn).toHaveBeenCalled();
  });

  it("opens the stream again with everything on each change while its hello gave no token", async () => {
    const h = setup();
    h.manager.subscribe("demo.item.list", {}, () => {});
    await h.clock.advance(150);
    h.net.calls[0].push('event: hello\ndata: {"stream":"0192-stream"}\n\n');
    await settle();

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);

    expect(h.net.posts).toEqual([]);
    expect(h.net.calls).toHaveLength(2);
    expect(h.net.calls[1].subs.map((sub) => sub.op)).toEqual(["demo.item.list", "demo.item.stats"]);
  });

  it("asks again with its next change for a subscription the stream let go", async () => {
    const h = setup();
    const app = h.manager.subscribe("demo.item.list", {}, () => {});
    const call = await goLive(h);
    call.push(droppedFrame(app.id));
    await settle();

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);

    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op).sort())).toEqual([["demo.item.list", "demo.item.stats"]]);
  });

  it("asks again for a subscription the stream let go as soon as someone else follows it", async () => {
    const h = setup();
    const window = h.manager.subscribe("demo.item.list", {}, () => {});
    const call = await goLive(h);
    call.push(droppedFrame(window.id));
    await settle();
    expect(h.net.posts).toEqual([]);

    const reopened = h.manager.subscribe("demo.item.list", {}, () => {});
    await h.clock.advance(150);

    expect(reopened.id).toBe(window.id);
    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.list"]]);
  });

  it("askDropped() asks at once for what the stream let go, alone, and for nothing when it let go of nothing", async () => {
    const h = setup();
    const list = h.manager.subscribe("demo.item.list", {}, () => {});
    h.manager.subscribe("demo.item.stats", {}, () => {});
    const call = await goLive(h);
    h.manager.askDropped();
    expect(h.net.posts).toEqual([]);

    call.push(droppedFrame(list.id));
    await settle();
    h.manager.askDropped();

    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.list"]]);
    expect(h.net.calls).toHaveLength(1);
  });

  it("does not ask again for a subscription whose error the stream kept", async () => {
    const h = setup();
    const list = h.manager.subscribe("demo.item.list", {}, () => {});
    const call = await goLive(h);
    call.push(`event: error\ndata: ${JSON.stringify({ id: list.id, error: { code: "internal_error", message: "x" } })}\n\n`);
    await settle();

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);

    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.stats"]]);
  });

  it("after a reconnection, changes are told against what the new stream opened with", async () => {
    const h = setup();
    h.manager.subscribe("demo.item.list", {}, () => {});
    await goLive(h);
    h.manager.reconnect();
    const second = h.net.calls[1];
    second.push(HELLO);
    await settle();

    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);

    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.stats"]]);
    expect(h.net.calls).toHaveLength(2);
  });

  it("closes the stream when the last subscription goes, without a change", async () => {
    const h = setup();
    const off = h.manager.subscribe("demo.item.list", {}, () => {});
    const call = await goLive(h);

    off();
    await h.clock.advance(150);

    expect(call.aborted()).toBe(true);
    expect(h.net.posts).toEqual([]);
    expect(h.manager.status()).toBe("idle");
  });
});

describe("createStreamManager: running one subscription again", () => {
  it("sends that one subscription again to the open stream, alone, and opens nothing", async () => {
    const h = setup();
    const list = h.manager.subscribe("demo.item.list", {}, () => {});
    h.manager.subscribe("demo.item.stats", {}, () => {});
    await goLive(h);

    h.manager.rerun(list.id);
    await settle();

    expect(h.net.posts.map((post) => post.body)).toEqual([
      { token: TOKEN, seq: 1, add: [{ id: list.id, op: "demo.item.list", params: {} }], remove: [] },
    ]);
    expect(h.net.calls).toHaveLength(1);
  });

  it("asks nothing while the stream opens: its opening runs every subscription", async () => {
    const h = setup();
    const list = h.manager.subscribe("demo.item.list", {}, () => {});
    await h.clock.advance(150);

    h.manager.rerun(list.id);
    h.net.calls[0].push(HELLO);
    await settle();

    expect(h.net.posts).toEqual([]);
  });

  it("goes after the change on its way, with what changed meanwhile", async () => {
    const h = setup();
    h.net.postQueue.push({ kind: "held" });
    const list = h.manager.subscribe("demo.item.list", {}, () => {});
    await goLive(h);
    h.manager.subscribe("demo.item.stats", {}, () => {});
    await h.clock.advance(150);

    h.manager.rerun(list.id);
    await settle();
    expect(h.net.posts).toHaveLength(1);
    h.net.posts[0].release();
    await settle();

    expect(h.net.posts.map((post) => post.body.add.map((sub) => sub.op))).toEqual([["demo.item.stats"], ["demo.item.list"]]);
  });

  it("does nothing for a subscription the stream does not have", async () => {
    const h = setup();
    h.manager.subscribe("demo.item.list", {}, () => {});
    await goLive(h);

    h.manager.rerun("ffffffff");
    await settle();

    expect(h.net.posts).toEqual([]);
  });
});
