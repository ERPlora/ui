import { IonSegment } from '@ionic/vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import { answer, assistant, panel, posted, setUpPanel, tearDownPanel } from './__tests__/assistant-panel';
import { assistantWith } from './__tests__/assistant-state';
import { flush, memoryStorage } from './__tests__/mount-assistant';
import AssistantModeSwitch from './AssistantModeSwitch.vue';
import panelSource from './AssistantPanel.vue?raw';
import { browserTurns, MODE_KEY } from './browserMode';
import type { AssistantBrowser } from './config';
import { installAssistant } from './state';
import type { TurnOptions } from './stream';

const post = vi.fn(async (_body: unknown, options: TurnOptions) => {
  for (const frame of answer('ok')) options.onFrame(frame);
});
const context = vi.fn<AssistantBrowser['context']>(async () => ({ instructions: '', index: '', operations: [] }));
const BROWSER: AssistantBrowser = { turnUrl: '/api/assistant/browser/turn', context, tools: () => [] };

beforeEach(() => {
  vi.clearAllMocks();
  setUpPanel();
  vi.stubGlobal('localStorage', memoryStorage());
});
afterEach(tearDownPanel);

/** The panel of a host that has both modes, open on its conversation. */
async function panelWithModes() {
  const both = assistantWith(post, memoryStorage(), memoryStorage(), { browser: browserTurns(BROWSER, { storage: localStorage, post }) });
  installAssistant(both);
  both.setOpen(true);
  const m = await panel({ open: false, config: { browser: BROWSER } });
  await flush();
  return { ...m, both };
}

const titleIcon = (m: Awaited<ReturnType<typeof panel>>) => m.wrapper.get('.assistant-title').getComponent(HubIcon).props('name');

describe('AssistantPanel: the mode of the assistant', () => {
  it('a host with one mode sees its header as always: the title and the buttons', async () => {
    const m = await panel();
    await assistant.ask('Hola');
    await flush();
    expect(posted).toHaveLength(1);
    expect(m.wrapper.findComponent(AssistantModeSwitch).exists()).toBe(false);
    const head = m.wrapper.get('.assistant-head');
    expect(titleIcon(m)).toBe('ion:sparkles-outline');
    expect(head.classes()).toEqual(['assistant-head']);
    expect([...head.element.children].map((part) => part.getAttribute('data-testid') ?? part.className)).toEqual([
      'assistant-title', 'assistant-new', 'assistant-close',
    ]);
  });

  it('a host with both chooses in the header: another mode starts a new conversation, whose turns reach the page’s client', async () => {
    const m = await panelWithModes();
    const choice = () => m.wrapper.get('.assistant-head').getComponent(AssistantModeSwitch);
    await m.both.ask('Hola');
    await flush();
    expect(choice().props('mode')).toBe('server');
    expect(titleIcon(m)).toBe('ion:sparkles-outline');
    choice().getComponent(IonSegment).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'browser' } }));
    await flush();
    expect(choice().props('mode')).toBe('browser');
    expect(titleIcon(m)).toBe('lucide:bot');
    expect(localStorage.getItem(MODE_KEY)).toBe('browser');
    expect(m.wrapper.findAll('[data-testid="assistant-bubble-user"]')).toHaveLength(0);
    await m.both.ask('Hola');
    expect(context).toHaveBeenCalledWith(m.client);
  });

  it('on a panel too narrow for one line, the modes go to a line of their own under the title and the buttons', () => {
    expect(panelSource).toMatch(/\.assistant-panel \{[^}]*container: assistant-panel \/ inline-size;/);
    const narrow = /@container assistant-panel \(max-width: 24rem\) \{([\s\S]*?)\n\}/.exec(panelSource)?.[1] ?? '';
    expect(narrow).toMatch(/\.assistant-head:has\(\.assistant-head-mode\) \{\s*flex-wrap: wrap;/);
    expect(narrow).toMatch(/\.assistant-head-mode \{\s*flex: 1 0 100%;\s*order: 1;/);
  });
});
