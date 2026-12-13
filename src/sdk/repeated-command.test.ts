import { describe, expect, it } from "vitest";
import { ApiError } from "./errors";
import { REPEAT_WINDOW_MS, createRepeatedCommands } from "./repeated-command";

const CONFIRM = "POST /api/reservation/reservations/confirm {\"id\":\"r1\"}";
const OTHER = "POST /api/reservation/reservations/confirm {\"id\":\"r2\"}";
const ADD_LINE = "POST /api/sale/orders/add_line {\"order_id\":\"o1\",\"product_id\":\"p1\"}";
const conflict = () => new ApiError(409, "reservation.illegal_transition", "This reservation is confirmed: it cannot be confirmed.");

/** A request whose answer the test gives when it wants. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

/** The commands as their caller sees them: the answer or, refused, what the refusal answers. */
function setup() {
  let clock = 1_000_000;
  const repeated = createRepeatedCommands({ now: () => clock });
  const commands = {
    send<T>(key: string, request: () => Promise<T>): Promise<T> {
      const sent = repeated.send(key, request);
      return sent.answer.catch((error: unknown) => sent.echo(error) ?? Promise.reject(error));
    },
  };
  return { commands, later: (ms: number) => (clock += ms) };
}

describe("createRepeatedCommands: a tap the device repeats", () => {
  it("a repeat refused as a conflict while the first is on its way answers what the first answered", async () => {
    const { commands } = setup();
    const first = deferred<string>();
    const answers = commands.send(CONFIRM, () => first.promise);
    const repeat = commands.send(CONFIRM, () => Promise.reject(conflict()));
    first.resolve("confirmed");
    await expect(answers).resolves.toBe("confirmed");
    await expect(repeat).resolves.toBe("confirmed");
  });

  it("a repeat refused as a conflict right after the first succeeded answers what the first answered", async () => {
    const { commands, later } = setup();
    await expect(commands.send(CONFIRM, () => Promise.resolve("confirmed"))).resolves.toBe("confirmed");
    later(REPEAT_WINDOW_MS);
    await expect(commands.send(CONFIRM, () => Promise.reject(conflict()))).resolves.toBe("confirmed");
  });

  it("the later of two sent together may be the one the server did: the earlier's refusal answers its answer", async () => {
    const { commands } = setup();
    const first = deferred<string>();
    const second = deferred<string>();
    const answers = commands.send(CONFIRM, () => first.promise);
    const repeat = commands.send(CONFIRM, () => second.promise);
    second.resolve("confirmed");
    first.reject(conflict());
    await expect(repeat).resolves.toBe("confirmed");
    await expect(answers).resolves.toBe("confirmed");
  });

  it("a third tap refused as well answers what the first answered", async () => {
    const { commands, later } = setup();
    await commands.send(CONFIRM, () => Promise.resolve("confirmed"));
    later(100);
    await expect(commands.send(CONFIRM, () => Promise.reject(conflict()))).resolves.toBe("confirmed");
    later(100);
    await expect(commands.send(CONFIRM, () => Promise.reject(conflict()))).resolves.toBe("confirmed");
  });

  it("a repeat the server accepts answers its own answer: adding the same line twice adds two", async () => {
    const { commands } = setup();
    await commands.send(ADD_LINE, () => Promise.resolve("line 1"));
    await expect(commands.send(ADD_LINE, () => Promise.resolve("line 2"))).resolves.toBe("line 2");
  });
});

describe("createRepeatedCommands: refusals that are the caller's", () => {
  it("a conflict once the window after the first is over", async () => {
    const { commands, later } = setup();
    await commands.send(CONFIRM, () => Promise.resolve("confirmed"));
    later(REPEAT_WINDOW_MS + 1);
    const refused = conflict();
    await expect(commands.send(CONFIRM, () => Promise.reject(refused))).rejects.toBe(refused);
  });

  it("a conflict once the window is over, even while an older one of the same command is still on its way", async () => {
    const { commands, later } = setup();
    const slow = deferred<string>();
    const stuck = commands.send(CONFIRM, () => slow.promise);
    await commands.send(CONFIRM, () => Promise.resolve("confirmed"));
    later(REPEAT_WINDOW_MS + 1);
    const refused = conflict();
    const late = commands.send(CONFIRM, () => Promise.reject(refused));
    const lost = new ApiError(0, "network_error", "No connection");
    slow.reject(lost);
    await expect(stuck).rejects.toBe(lost);
    await expect(late).rejects.toBe(refused);
  });

  it("a refusal that is not a conflict", async () => {
    const { commands } = setup();
    await commands.send(CONFIRM, () => Promise.resolve("confirmed"));
    const refused = new ApiError(422, "invalid_payload", "Check the form");
    await expect(commands.send(CONFIRM, () => Promise.reject(refused))).rejects.toBe(refused);
  });

  it("a conflict of another command, or of the same one for another record", async () => {
    const { commands } = setup();
    await commands.send(CONFIRM, () => Promise.resolve("confirmed"));
    const refused = conflict();
    await expect(commands.send(OTHER, () => Promise.reject(refused))).rejects.toBe(refused);
  });

  it("a conflict when the first failed too: each says its own refusal", async () => {
    const { commands } = setup();
    const first = deferred<string>();
    const answers = commands.send(CONFIRM, () => first.promise);
    const own = conflict();
    const repeat = commands.send(CONFIRM, () => Promise.reject(own));
    const firstRefusal = new ApiError(409, "reservation.illegal_transition", "This reservation is seated: it cannot be confirmed.");
    first.reject(firstRefusal);
    await expect(answers).rejects.toBe(firstRefusal);
    await expect(repeat).rejects.toBe(own);
  });

  it("a conflict with no command before it", async () => {
    const { commands } = setup();
    const refused = conflict();
    await expect(commands.send(CONFIRM, () => Promise.reject(refused))).rejects.toBe(refused);
  });
});
