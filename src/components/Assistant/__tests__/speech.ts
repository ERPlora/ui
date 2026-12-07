/** The browser's speech recognition, as Chrome tells it: it starts, hears sentences and ends, or fails. */
export class FakeRecognition {
  static last: FakeRecognition;
  /** How many recognitions were created; each test starts it at 0. */
  static created = 0;
  lang = '';
  continuous = false;
  interimResults = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null = null;
  starts = 0;
  stops = 0;
  aborts = 0;
  constructor() {
    FakeRecognition.last = this;
    FakeRecognition.created += 1;
  }
  start(): void {
    this.starts += 1;
  }
  stop(): void {
    this.stops += 1;
  }
  abort(): void {
    this.aborts += 1;
  }
  /** The browser is listening. */
  listen(): void {
    this.onstart?.();
  }
  /** Hears `words`; a sentence it is still making out when not `final`. */
  hear(words: string, final = true): void {
    const sentence = { isFinal: final, 0: { transcript: words } };
    this.onresult?.({ resultIndex: 0, results: [sentence] as unknown as ArrayLike<SpeechResult> });
  }
  fail(error: string): void {
    this.onerror?.({ error });
  }
  end(): void {
    this.onend?.();
  }
}

interface SpeechResult {
  isFinal: boolean;
  [index: number]: { transcript: string };
}

/** A browser that recognises speech, for a test's `voice`. */
export function microphone(): { SpeechRecognition: typeof FakeRecognition } {
  return { SpeechRecognition: FakeRecognition };
}
