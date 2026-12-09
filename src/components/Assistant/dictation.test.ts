import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { configure, flush, memoryStorage, mountAssistant } from './__tests__/mount-assistant';
import { FakeRecognition, microphone } from './__tests__/speech';
import { configureAssistant } from './config';
import { type Dictation, type DictationProblem, MAX_DICTATION_MS, useDictation } from './dictation';
import { type VoiceEnv } from './input';
import { type Assistant, createAssistant, installAssistant } from './state';
import type { TurnBody } from './stream';

let assistant: Assistant;
let posted: TurnBody[];
/** The hosts still mounted at the end of the test. */
const mounted: { unmount(): void }[] = [];

beforeEach(() => {
  FakeRecognition.created = 0;
  posted = [];
  assistant = createAssistant({
    storage: memoryStorage(),
    openStorage: memoryStorage(),
    post: async (body: TurnBody) => {
      posted.push(body);
    },
  });
  assistant.forUser('u1');
  installAssistant(assistant);
});

afterEach(() => {
  // No dictation outlives its test (nor its two-minute timer): unmounting throws each one away.
  for (const host of mounted.splice(0)) host.unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
  installAssistant(undefined);
  configureAssistant(undefined);
  document.body.innerHTML = '';
});

let dictation: Dictation;
let problems: DictationProblem[];

const Host = defineComponent({
  props: { voice: { type: Object, required: true }, into: { type: Function, default: undefined } },
  setup(props) {
    dictation = useDictation({
      voice: () => props.voice as VoiceEnv,
      onProblem: (problem) => problems.push(problem),
      ...(props.into ? { into: props.into as (words: string) => void } : {}),
    });
    return () => h('div');
  },
});

async function host(voice: VoiceEnv, locale: 'en' | 'es' = 'es', into?: (words: string) => void) {
  problems = [];
  configure();
  const m = await mountAssistant(Host, { locale, props: { voice, into } });
  const unmount = () => {
    const index = mounted.indexOf(handle);
    if (index >= 0) mounted.splice(index, 1);
    m.wrapper.unmount();
  };
  const handle = { unmount };
  mounted.push(handle);
  return { ...m, unmount };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await flush();
}

/** Taps, lets the browser start listening, says `words` and taps again. */
async function dictate(words = 'dos cafés'): Promise<void> {
  dictation.toggle();
  FakeRecognition.last.listen();
  FakeRecognition.last.hear(words);
  dictation.toggle();
  FakeRecognition.last.end();
  await settle();
}

describe('useDictation', () => {
  it('only where the browser recognises speech', async () => {
    await host(microphone());
    expect(dictation.available.value).toBe(true);
    await host({ SpeechRecognition: undefined });
    expect(dictation.available.value).toBe(false);
  });

  it('a tap listens and the next stops: the words land in the box after what was written, the panel opens, nothing is sent', async () => {
    await host(microphone());
    assistant.state.draft = 'Apunta ';
    dictation.toggle();
    expect(dictation.starting.value).toBe(true);
    FakeRecognition.last.listen();
    expect([dictation.starting.value, dictation.recording.value]).toEqual([false, true]);
    expect(assistant.state.open).toBe(false);
    FakeRecognition.last.hear('dos cafés');
    dictation.toggle();
    expect(FakeRecognition.last.stops).toBe(1);
    FakeRecognition.last.end();
    await settle();
    expect(assistant.state.draft).toBe('Apunta dos cafés');
    expect(assistant.state.open).toBe(true);
    expect([dictation.recording.value, dictation.starting.value]).toEqual([false, false]);
    expect(posted).toEqual([]);
    expect(problems).toEqual([]);
  });

  it('a screen with its own box takes the words: the assistant\'s box and its panel stay as they were', async () => {
    const heard: string[] = [];
    await host(microphone(), 'es', (words) => heard.push(words));
    assistant.state.draft = 'Apunta';
    await dictate('ventas de este mes');
    expect(heard).toEqual(['ventas de este mes']);
    expect([assistant.state.draft, assistant.state.open]).toEqual(['Apunta', false]);
  });

  it('offline a tap does not listen and says so, because the browser hears over the internet', async () => {
    await host(microphone());
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    dictation.toggle();
    expect(FakeRecognition.created).toBe(0);
    expect(problems).toEqual(['offline']);
    expect([dictation.starting.value, dictation.recording.value]).toEqual([false, false]);
  });

  it('losing the connection while it listens: the next tap throws the dictation away and says why', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    dictation.toggle();
    expect([FakeRecognition.last.aborts, FakeRecognition.last.stops]).toEqual([1, 0]);
    expect(problems).toEqual(['offline']);
    expect(dictation.recording.value).toBe(false);
  });

  it('into an empty box the words land alone', async () => {
    await host(microphone());
    await dictate();
    expect(assistant.state.draft).toBe('dos cafés');
  });

  it('each sentence lands as the browser finishes hearing it, while it still listens', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos cafés');
    FakeRecognition.last.hear('y una tarta');
    expect(assistant.state.draft).toBe('dos cafés y una tarta');
    expect(dictation.recording.value).toBe(true);
  });

  it('words the browser is still making out are not written until it is sure', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos', false);
    expect(assistant.state.draft).toBe('');
  });

  it('hears in the language of the screen, with its region, and goes on until a tap stops it', async () => {
    await host(microphone(), 'es');
    dictation.toggle();
    expect(FakeRecognition.last.lang).toBe('es-ES');
    expect(FakeRecognition.last.continuous).toBe(true);
    dictation.cancel();
    await host(microphone(), 'en');
    dictation.toggle();
    expect(FakeRecognition.last.lang).toBe('en-US');
  });

  it('it ends by itself when the person stops talking: the words stay in the box', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos cafés');
    FakeRecognition.last.end();
    await settle();
    expect([assistant.state.draft, dictation.recording.value]).toEqual(['dos cafés', false]);
    expect(problems).toEqual([]);
  });

  // One dictation per tap.
  it('while the browser asks for the microphone, another tap starts no second dictation', async () => {
    await host(microphone());
    dictation.toggle();
    dictation.toggle();
    expect(FakeRecognition.created).toBe(1);
    FakeRecognition.last.listen();
    expect(dictation.recording.value).toBe(true);
  });

  it('a dictation nobody said anything in is said as empty, and the box and the panel stay as they were', async () => {
    await host(microphone());
    assistant.state.draft = 'Apunta';
    await dictate('');
    expect(problems).toEqual(['empty']);
    expect([assistant.state.draft, assistant.state.open]).toEqual(['Apunta', false]);
    expect(dictation.recording.value).toBe(false);
  });

  it('a browser that hears nothing is said as empty once', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.fail('no-speech');
    FakeRecognition.last.end();
    await settle();
    expect(problems).toEqual(['empty']);
  });

  it('a refused microphone is denied', async () => {
    for (const error of ['not-allowed', 'service-not-allowed']) {
      problems = [];
      await host(microphone());
      dictation.toggle();
      FakeRecognition.last.fail(error);
      FakeRecognition.last.end();
      await settle();
      expect(problems).toEqual(['denied']);
      expect(dictation.recording.value).toBe(false);
    }
  });

  it('inside the installed app no dictation is offered', async () => {
    const win = window as unknown as { __TAURI__?: unknown };
    win.__TAURI__ = { core: { invoke: vi.fn(async () => null) } };
    try {
      await host(microphone());
      expect(dictation.available.value).toBe(false);
    } finally {
      delete win.__TAURI__;
    }
  });

  it('a recognition that fails is said as failed, logged, and the box and the panel stay as they were', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await host(microphone());
    assistant.state.draft = 'Apunta';
    dictation.toggle();
    FakeRecognition.last.fail('network');
    FakeRecognition.last.end();
    await settle();
    expect(problems).toEqual(['failed']);
    expect([assistant.state.draft, assistant.state.open]).toEqual(['Apunta', false]);
    expect([dictation.recording.value, dictation.starting.value]).toEqual([false, false]);
    expect(logged).toHaveBeenCalled();
  });

  it('a recognition that does not start is said as failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await host({
      SpeechRecognition: class {
        start(): void {
          throw new DOMException('busy', 'InvalidStateError');
        }
      } as unknown as VoiceEnv['SpeechRecognition'],
    });
    dictation.toggle();
    await settle();
    expect(problems).toEqual(['failed']);
    expect(dictation.starting.value).toBe(false);
  });

  it('a failure after words were heard keeps them and says nothing', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos cafés');
    FakeRecognition.last.fail('network');
    FakeRecognition.last.end();
    await settle();
    expect([assistant.state.draft, problems]).toEqual(['dos cafés', []]);
  });

  it('at two minutes it stops by itself and what was said is in the box', async () => {
    await host(microphone());
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos cafés');
    await vi.advanceTimersByTimeAsync(MAX_DICTATION_MS);
    expect(FakeRecognition.last.stops).toBe(1);
    FakeRecognition.last.end();
    vi.useRealTimers();
    await settle();
    expect([dictation.recording.value, assistant.state.draft, assistant.state.open]).toEqual([false, 'dos cafés', true]);
  });

  it('cancel ends the dictation and throws away what it hears from then on', async () => {
    await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos cafés');
    dictation.cancel();
    FakeRecognition.last.hear('y una tarta');
    FakeRecognition.last.fail('aborted');
    FakeRecognition.last.end();
    await settle();
    expect(FakeRecognition.last.aborts).toBe(1);
    expect([assistant.state.draft, assistant.state.open, problems]).toEqual(['dos cafés', true, []]);
    expect(dictation.recording.value).toBe(false);
  });

  it('leaving the screen ends the dictation and what it hears from then on is not written', async () => {
    const m = await host(microphone());
    dictation.toggle();
    FakeRecognition.last.listen();
    m.unmount();
    FakeRecognition.last.hear('dos cafés');
    FakeRecognition.last.end();
    await settle();
    expect([assistant.state.draft, assistant.state.open]).toEqual(['', false]);
    expect(FakeRecognition.last.aborts).toBe(1);
  });

  it('leaving the screen while the browser asks for the microphone: it does not listen when it arrives', async () => {
    const m = await host(microphone());
    dictation.toggle();
    m.unmount();
    FakeRecognition.last.listen();
    expect([dictation.starting.value, dictation.recording.value]).toEqual([false, false]);
    expect(FakeRecognition.last.aborts).toBeGreaterThanOrEqual(1);
  });
});
