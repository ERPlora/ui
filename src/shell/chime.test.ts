import { afterEach, describe, expect, it, vi } from 'vitest';

import { Chime, CHIME_TONES } from './chime';
import * as shell from './index';

const contexts: FakeContext[] = [];

class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  waves: string[] = [];
  notes: number[] = [];
  peaks: number[] = [];
  resume = vi.fn(async () => {
    this.state = 'running';
  });

  constructor() {
    contexts.push(this);
  }

  createGain() {
    const peaks = this.peaks;
    return {
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: (value: number) => {
          if (value > 0) peaks.push(value);
        },
      },
      connect: vi.fn(),
    };
  }

  createOscillator() {
    const { waves, notes } = this;
    return {
      set type(value: string) {
        waves.push(value);
      },
      frequency: { setValueAtTime: (value: number) => notes.push(value) },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
  }
}

/** Not allowed to start yet, and allowed as soon as it is asked. */
class SuspendedContext extends FakeContext {
  state = 'suspended';
}

/** The browser waits for a gesture: asking to start before one stays unanswered, as the Web Audio spec says. */
class LockedContext extends FakeContext {
  state = 'suspended';
  resume = vi.fn(() => new Promise<void>(() => undefined));
}

/** Starts only at a gesture, and then every start it left unanswered is answered at once, as the Web Audio spec says. */
class GestureContext extends FakeContext {
  state = 'suspended';
  private unanswered: (() => void)[] = [];
  resume = vi.fn(() => new Promise<void>((done) => this.unanswered.push(done)));

  start(): void {
    this.state = 'running';
    this.unanswered.splice(0).forEach((done) => done());
  }
}

class ClosedContext extends FakeContext {
  state = 'suspended';
  resume = vi.fn(() => Promise.reject(new DOMException('closed', 'InvalidStateError')));
}

class BrokenContext extends FakeContext {
  createOscillator(): never {
    throw new DOMException('no output device', 'NotSupportedError');
  }
}

class RefusedContext {
  constructor() {
    throw new DOMException('too many contexts', 'NotSupportedError');
  }
}

function only(): FakeContext {
  expect(contexts).toHaveLength(1);
  return contexts[0] as FakeContext;
}

function settle(): Promise<void> {
  return new Promise((done) => setTimeout(done, 0));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  contexts.length = 0;
});

describe('Chime', () => {
  it('is exported from @erplora/ui/shell with its three tones', () => {
    expect(shell.Chime).toBe(Chime);
    expect(shell.CHIME_TONES).toBe(CHIME_TONES);
    expect(CHIME_TONES).toEqual(['chime', 'bell', 'buzzer']);
  });

  it.each([
    ['chime', 'sine', [880, 1320]],
    ['bell', 'triangle', [1568, 2349]],
    ['buzzer', 'square', [330, 330]],
  ] as const)('rings the %s as two short %s notes', (tone, wave, notes) => {
    vi.stubGlobal('AudioContext', FakeContext);

    new Chime().play({ tone, volume: 100 });

    expect(only().waves).toEqual([wave, wave]);
    expect(only().notes).toEqual(notes);
    expect(only().peaks).toEqual([0.5, 0.5]);
  });

  it('rings a tone it does not know as the chime', () => {
    vi.stubGlobal('AudioContext', FakeContext);

    new Chime().play({ tone: 'siren' as never, volume: 100 });

    expect(only().waves).toEqual(['sine', 'sine']);
    expect(only().notes).toEqual([880, 1320]);
  });

  it.each([
    [70, 0.35],
    [250, 0.5],
    [Number.NaN, 0.35],
  ])('rings a volume of %s at a gain of %s', (volume, peak) => {
    vi.stubGlobal('AudioContext', FakeContext);

    new Chime().play({ tone: 'chime', volume });

    expect(only().peaks).toEqual([expect.closeTo(peak), expect.closeTo(peak)]);
  });

  it.each([0, -20])('a volume of %s is silence by choice: nothing rings and nothing is reported', (volume) => {
    vi.stubGlobal('AudioContext', FakeContext);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    new Chime().play({ tone: 'bell', volume });

    expect(only().notes).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('opens one audio context for the whole session, however many times it rings', () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const chime = new Chime();

    chime.play({ tone: 'chime', volume: 70 });
    chime.play({ tone: 'buzzer', volume: 70 });

    expect(only().notes).toEqual([880, 1320, 330, 330]);
  });

  it.each([
    ['without Web Audio', undefined],
    ['when the browser refuses to open audio', RefusedContext],
  ])('%s it stays silent and says so once', (_case, context) => {
    vi.stubGlobal('AudioContext', context);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const chime = new Chime();

    expect(() => chime.play({ tone: 'chime', volume: 70 })).not.toThrow();
    expect(() => chime.play({ tone: 'chime', volume: 70 })).not.toThrow();

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a chime that cannot ring is reported and the screen goes on', () => {
    vi.stubGlobal('AudioContext', BrokenContext);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(() => new Chime().play({ tone: 'chime', volume: 70 })).not.toThrow();

    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('Chime, when the browser will not play sound before a gesture', () => {
  it('rings as soon as the browser lets the audio start', async () => {
    vi.stubGlobal('AudioContext', SuspendedContext);

    new Chime().play({ tone: 'chime', volume: 70 });
    await settle();

    expect(only().resume).toHaveBeenCalledTimes(1);
    expect(only().notes).toEqual([880, 1320]);
  });

  it.each(['pointerup', 'keydown'])('starts the audio at the next %s', (gesture) => {
    vi.stubGlobal('AudioContext', LockedContext);

    new Chime().play({ tone: 'chime', volume: 70 });
    expect(only().resume).toHaveBeenCalledTimes(1);
    expect(only().notes).toEqual([]);

    document.dispatchEvent(new Event(gesture));

    expect(only().resume).toHaveBeenCalledTimes(2);
  });

  it('waits for one gesture however many times it rings, and again after a gesture that did not start it', () => {
    vi.stubGlobal('AudioContext', LockedContext);
    const chime = new Chime();

    chime.play({ tone: 'chime', volume: 70 });
    chime.play({ tone: 'chime', volume: 70 });
    document.dispatchEvent(new Event('pointerup'));
    expect(only().resume).toHaveBeenCalledTimes(3);

    document.dispatchEvent(new Event('pointerup'));
    expect(only().resume).toHaveBeenCalledTimes(3);

    chime.play({ tone: 'chime', volume: 70 });
    document.dispatchEvent(new Event('keydown'));
    expect(only().resume).toHaveBeenCalledTimes(5);
  });

  it('rings once, as the last ring asked for, when the audio starts after several arrivals', async () => {
    vi.stubGlobal('AudioContext', GestureContext);
    const chime = new Chime();

    chime.play({ tone: 'chime', volume: 70 });
    chime.play({ tone: 'chime', volume: 70 });
    chime.play({ tone: 'buzzer', volume: 100 });
    document.dispatchEvent(new Event('pointerup'));
    (only() as GestureContext).start();
    await settle();

    expect(only().notes).toEqual([330, 330]);
    expect(only().peaks).toEqual([0.5, 0.5]);
  });

  it('audio that will never start is reported, without an unhandled rejection', async () => {
    vi.stubGlobal('AudioContext', ClosedContext);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    new Chime().play({ tone: 'chime', volume: 70 });
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new Event('pointerup'));
    await settle();

    expect(only().notes).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
