import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { assistantWith, hub } from './__tests__/assistant-state';
import { configure, memoryStorage, mountAssistant } from './__tests__/mount-assistant';
import { says } from './__tests__/page-tools';
import { browserTurns, MODE_KEY } from './browserMode';
import { type AssistantBrowser, configureAssistant } from './config';
import { type Assistant, installAssistant } from './state';
import { type AssistantModeChoice, useAssistantMode } from './useAssistantMode';

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});
afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
  vi.unstubAllGlobals();
});

const BROWSER: AssistantBrowser = {
  turnUrl: '/api/assistant/browser/turn',
  context: async () => ({ instructions: '', index: '', operations: [] }),
  tools: () => [],
};

async function mounted(browser: AssistantBrowser | undefined = BROWSER, storage = memoryStorage()) {
  configure({ browser });
  const { post } = hub(says('Hola.'));
  const assistant: Assistant = assistantWith(post, storage, memoryStorage(), { browser: browserTurns(browser, { storage: localStorage, post: post as never }) });
  installAssistant(assistant);
  let choice!: AssistantModeChoice;
  await mountAssistant(defineComponent(() => {
    choice = useAssistantMode();
    return () => h('i', choice.mode.value);
  }));
  return { assistant, choice };
}

describe('the choice of the mode (`useAssistantMode`)', () => {
  it('is not there for a host without the browser mode, and choosing it does nothing', async () => {
    configure();
    installAssistant(assistantWith(vi.fn()));
    let choice!: AssistantModeChoice;
    await mountAssistant(defineComponent(() => {
      choice = useAssistantMode();
      return () => null;
    }));
    choice.choose('browser');
    expect([choice.available, choice.mode.value, localStorage.getItem(MODE_KEY)]).toEqual([false, 'server', null]);
  });

  it('starts a new conversation in the chosen mode and remembers it on the device', async () => {
    const { assistant, choice } = await mounted();
    await assistant.ask('Hola');
    expect([choice.available, choice.mode.value]).toEqual([true, 'server']);
    choice.choose('browser');
    expect([choice.mode.value, assistant.state.thread.bubbles, localStorage.getItem(MODE_KEY)]).toEqual(['browser', [], 'browser']);
    choice.choose('server');
    expect([choice.mode.value, localStorage.getItem(MODE_KEY)]).toEqual(['server', 'server']);
  });

  it('choosing the mode of the open conversation keeps the conversation', async () => {
    const { assistant, choice } = await mounted();
    await assistant.ask('Hola');
    localStorage.setItem(MODE_KEY, 'browser');
    choice.choose('server');
    expect([assistant.state.thread.bubbles.length, localStorage.getItem(MODE_KEY)]).toEqual([2, 'server']);
  });

  it('where the browser’s is the only one (`only`), there is nothing to choose: its conversation stays', async () => {
    const { assistant, choice } = await mounted({ ...BROWSER, only: true });
    await assistant.ask('Hola');
    choice.choose('server');
    expect([choice.available, choice.only, choice.mode.value, assistant.state.thread.bubbles.length]).toEqual([true, true, 'browser', 2]);
    expect(localStorage.getItem(MODE_KEY)).toBeNull();
  });

  it('a host with both modes, or with the server’s alone, has a choice or none, never «only»', async () => {
    const { choice } = await mounted();
    expect(choice.only).toBe(false);
  });
});
