import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { accessibleName, configure, flush, memoryStorage, mountAssistant } from './__tests__/mount-assistant';
import { FakeRecognition, microphone } from './__tests__/speech';
import { configureAssistant } from './config';
import type { DictationProblem } from './dictation';
import { type Assistant, createAssistant, installAssistant } from './state';
import DictateButton from './DictateButton.vue';

let assistant: Assistant;

beforeEach(() => {
  FakeRecognition.created = 0;
  assistant = createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined });
  assistant.forUser('u1');
  installAssistant(assistant);
});

afterEach(() => {
  vi.restoreAllMocks();
  installAssistant(undefined);
  configureAssistant(undefined);
  document.body.innerHTML = '';
});

interface ButtonOptions {
  voice?: object;
  into?: (words: string) => void;
  disabled?: boolean;
  locale?: 'en' | 'es';
}

async function button(options: ButtonOptions = {}) {
  configure();
  const problems: (DictationProblem | null)[] = [];
  const m = await mountAssistant(DictateButton, {
    locale: options.locale ?? 'es',
    props: {
      voice: options.voice ?? microphone(),
      testid: 'box-mic',
      disabled: options.disabled ?? false,
      onProblem: (problem: DictationProblem | null) => problems.push(problem),
      ...(options.into ? { into: options.into } : {}),
    },
  });
  return { ...m, problems };
}

type Mounted = Awaited<ReturnType<typeof button>>;

const mic = (m: Mounted) => m.wrapper.get('[data-testid="box-mic"]');

async function tap(m: Mounted) {
  await mic(m).trigger('click');
  for (let i = 0; i < 3; i += 1) await flush();
}

async function settle() {
  for (let i = 0; i < 6; i += 1) await flush();
}

describe('DictateButton', () => {
  it('is the microphone alone: its name and its tooltip say what a tap does', async () => {
    const m = await button();
    expect([accessibleName(mic(m).element), mic(m).attributes('title')]).toEqual(['Dictar por voz', 'Dictar por voz']);
    expect(mic(m).text()).toBe('');
  });

  it('speaks the language of the screen', async () => {
    const m = await button({ locale: 'en' });
    expect(accessibleName(mic(m).element)).toBe('Dictate by voice');
  });

  it('while it listens it is red and says it stops the recording; the words go where the screen says', async () => {
    const heard: string[] = [];
    const m = await button({ into: (words) => heard.push(words) });
    await tap(m);
    FakeRecognition.last.listen();
    await settle();
    expect(accessibleName(mic(m).element)).toBe('Detener la grabación');
    expect(mic(m).attributes('color')).toBe('danger');
    FakeRecognition.last.hear('ventas de este mes');
    await tap(m);
    FakeRecognition.last.end();
    await settle();
    expect(heard).toEqual(['ventas de este mes']);
    expect(accessibleName(mic(m).element)).toBe('Dictar por voz');
    expect([assistant.state.draft, assistant.state.open]).toEqual(['', false]);
  });

  it('without a box of its own the words land in the assistant\'s', async () => {
    const m = await button();
    await tap(m);
    FakeRecognition.last.listen();
    FakeRecognition.last.hear('dos cafés');
    FakeRecognition.last.end();
    await settle();
    expect(assistant.state.draft).toBe('dos cafés');
  });

  it('each tap clears what it said before, and a refused microphone is said', async () => {
    const m = await button();
    await tap(m);
    FakeRecognition.last.fail('not-allowed');
    FakeRecognition.last.end();
    await settle();
    expect(m.problems).toEqual([null, 'denied']);
  });

  it('offline a tap says so and listens to nothing', async () => {
    const m = await button();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await tap(m);
    expect(m.problems).toEqual([null, 'offline']);
    expect(FakeRecognition.created).toBe(0);
  });

  it('is not there where the browser cannot recognise speech', async () => {
    const m = await button({ voice: {} });
    expect(m.wrapper.find('[data-testid="box-mic"]').exists()).toBe(false);
  });

  it('is off while its screen is busy', async () => {
    const m = await button({ disabled: true });
    expect(mic(m).attributes('disabled')).toBeDefined();
  });
});
