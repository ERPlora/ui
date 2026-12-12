// A tablet often repeats a tap. When the repeat of a command reaches the server while the first is on its way, or right
// after the first succeeded, the server refuses it as a conflict (409) because the first already did what it asked: the
// reservation is confirmed, the ticket served. That refusal is the echo of our own success, so the repeat answers what
// the first answered and nothing says the action failed. A repeat the server accepts (adding the same line twice) keeps
// its own answer, and any other refusal stays the caller's.
import { ApiError } from "./errors";

/** How long after a command succeeded the same command, refused as a conflict, still counts as its repeat. */
export const REPEAT_WINDOW_MS = 1000;

/** A request on its way: the server's answer, and what to answer instead when the server refuses it. */
export interface Sent<T> {
  answer: Promise<T>;
  /** For a conflict, the answer of the same command it echoes, or `error` again; `null` for any other failure. */
  echo(error: unknown): Promise<T> | null;
}

export interface RepeatedCommands {
  /** Sends `request`, the command `key` names (its method, address and body). */
  send<T>(key: string, request: () => Promise<T>): Sent<T>;
}

type Outcome = { ok: true; value: unknown } | { ok: false };

interface Attempt {
  sentAt: number;
  settledAt?: number;
  outcome: Promise<Outcome>;
}

const isConflict = (error: unknown): boolean => error instanceof ApiError && error.status === 409;

export function createRepeatedCommands(options: { now?: () => number } = {}): RepeatedCommands {
  const now = options.now ?? (() => Date.now());
  const attempts = new Map<string, Attempt[]>();

  /** Drops what can no longer be the first of a repeat: settled more than the window before any still on its way. */
  function forget(): void {
    for (const [key, list] of attempts) {
      const since = Math.min(now(), ...list.filter((a) => a.settledAt === undefined).map((a) => a.sentAt));
      const kept = list.filter((a) => a.settledAt === undefined || a.settledAt >= since - REPEAT_WINDOW_MS);
      if (kept.length === 0) attempts.delete(key);
      else attempts.set(key, kept);
    }
  }

  /** What another attempt of `key` alive with `mine` succeeded with; `undefined` when none did. */
  async function doneByAnother(key: string, mine: Attempt): Promise<Outcome | undefined> {
    const others = (attempts.get(key) ?? []).filter(
      (other) => other !== mine && (other.settledAt === undefined || other.settledAt >= mine.sentAt - REPEAT_WINDOW_MS),
    );
    const outcomes = await Promise.all(others.map((other) => other.outcome));
    return outcomes.find((outcome) => outcome.ok);
  }

  function send<T>(key: string, request: () => Promise<T>): Sent<T> {
    forget();
    const answer = request();
    const attempt: Attempt = {
      sentAt: now(),
      outcome: answer.then(
        (value): Outcome => ({ ok: true, value }),
        (): Outcome => ({ ok: false }),
      ),
    };
    void attempt.outcome.then(() => (attempt.settledAt = now()));
    attempts.set(key, [...(attempts.get(key) ?? []), attempt]);
    const echo = (error: unknown): Promise<T> | null => {
      if (!isConflict(error)) return null;
      return doneByAnother(key, attempt).then((done) => {
        if (done?.ok) return done.value as T;
        throw error;
      });
    };
    return { answer, echo };
  }

  return { send };
}
