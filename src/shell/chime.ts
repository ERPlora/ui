// Two short notes made with Web Audio, so there is no sound file to fetch (the CSP allows nothing from the network). One
// AudioContext per Chime, because browsers cap how many a page opens. Every path is non-fatal: a screen that stops
// working because the browser would not give it a speaker is far worse than a silent one.
// Safari on the iPhone starts the audio only when it is asked to inside a touch or a key, and an earlier touch does not
// count: the audio is opened and started at the page's first gesture, so a ring that comes later sounds when it comes.

const TONE_SECONDS = 0.12;
const GAP_SECONDS = 0.03;
/** The gain at volume 100; volume 70 gives 0.35. */
const PEAK_GAIN_AT_MAX_VOLUME = 0.5;
const DEFAULT_VOLUME = 70;
// A touch counts as a gesture that lets a page play sound when the finger lifts, not when it lands.
const GESTURES = ['pointerup', 'keydown'] as const;

const TONES = {
  /** A rising pair: the default. */
  chime: { wave: 'sine', notes: [880, 1320] },
  /** Brighter and higher, for a room where the chime blends in. */
  bell: { wave: 'triangle', notes: [1568, 2349] },
  /** Low, harsh and repeated: it carries over a loud room. */
  buzzer: { wave: 'square', notes: [330, 330] },
} as const satisfies Record<string, { wave: OscillatorType; notes: readonly number[] }>;

export type ChimeTone = keyof typeof TONES;

export const CHIME_TONES = Object.keys(TONES) as ChimeTone[];

export interface ChimeOptions {
  tone: ChimeTone;
  /** 0–100; out of range is clamped, and 0 is silence. */
  volume: number;
}

interface Ring {
  peak: number;
  wave: OscillatorType;
  notes: readonly number[];
}

function ringFor({ tone, volume }: ChimeOptions): Ring {
  const spec = TONES[tone] ?? TONES.chime;
  const level = Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : DEFAULT_VOLUME;
  return { peak: (level / 100) * PEAK_GAIN_AT_MAX_VOLUME, wave: spec.wave, notes: spec.notes };
}

function reportNoStart(error: unknown): void {
  console.warn('[chime] the browser would not start the audio', error);
}

export class Chime {
  private context?: AudioContext;
  private reported = false;
  private waitingForGesture = false;
  private queued?: Ring;

  constructor() {
    this.awaitGesture();
  }

  play(options: ChimeOptions): void {
    const context = this.audio();
    if (!context) return;
    const ring = ringFor(options);
    if (context.state !== 'suspended') {
      this.ring(context, ring);
      return;
    }
    // Until the page gets a gesture the browser leaves the resume unanswered, so the gesture is awaited right away.
    // When it starts, every unanswered resume is answered at once: only the last ring sounds, not a pile of them.
    this.queued = ring;
    this.awaitGesture();
    context
      .resume()
      .then(() => this.ringQueued(context))
      .catch(reportNoStart);
  }

  private audio(): AudioContext | undefined {
    if (this.context) return this.context;
    try {
      if (globalThis.AudioContext) this.context = new AudioContext();
    } catch {
      this.context = undefined;
    }
    if (!this.context && !this.reported) {
      this.reported = true;
      console.warn('[chime] this browser gives no Web Audio: the screen cannot ring');
    }
    return this.context;
  }

  private awaitGesture(): void {
    if (this.waitingForGesture) return;
    this.waitingForGesture = true;
    const start = () => {
      this.waitingForGesture = false;
      GESTURES.forEach((gesture) => document.removeEventListener(gesture, start));
      this.audio()?.resume().catch(reportNoStart);
    };
    GESTURES.forEach((gesture) => document.addEventListener(gesture, start));
  }

  private ringQueued(context: AudioContext): void {
    const ring = this.queued;
    this.queued = undefined;
    if (ring) this.ring(context, ring);
  }

  private ring(context: AudioContext, { peak, wave, notes }: Ring): void {
    if (peak <= 0) return;
    try {
      let at = context.currentTime;
      for (const note of notes) {
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(peak, at + 0.01);
        gain.gain.linearRampToValueAtTime(0, at + TONE_SECONDS);
        gain.connect(context.destination);
        const oscillator = context.createOscillator();
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(note, at);
        oscillator.connect(gain);
        oscillator.start(at);
        oscillator.stop(at + TONE_SECONDS);
        at += TONE_SECONDS + GAP_SECONDS;
      }
    } catch (error) {
      console.warn('[chime] the chime could not ring', error);
    }
  }
}
