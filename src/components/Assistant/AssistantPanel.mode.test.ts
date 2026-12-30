import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import { answer, assistant, panel, setUpPanel, tearDownPanel } from './__tests__/assistant-panel';
import { assistantWith } from './__tests__/assistant-state';
import { flush, memoryStorage } from './__tests__/mount-assistant';
import { browserTurns, keepMode } from './browserMode';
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

type Mounted = Awaited<ReturnType<typeof panel>>;
const titleIcon = (m: Mounted) => m.wrapper.get('.assistant-title').getComponent(HubIcon).props('name');
const headParts = (m: Mounted) =>
  [...m.wrapper.get('.assistant-head').element.children].map((part) => part.getAttribute('data-testid') ?? part.className);

describe('AssistantPanel: the mode of the assistant', () => {
  it('its header is the title and the buttons, in a host with one mode and in one with both', async () => {
    const one = await panel();
    await assistant.ask('Hola');
    await flush();
    expect(headParts(one)).toEqual(['assistant-title', 'assistant-new', 'assistant-close']);
    expect(titleIcon(one)).toBe('ion:sparkles-outline');
    one.wrapper.unmount();
    const both = await panelWithModes();
    await both.both.ask('Hola');
    await flush();
    expect(headParts(both)).toEqual(['assistant-title', 'assistant-new', 'assistant-close']);
  });

  it('the icon of its title is the one of the mode of the open conversation', async () => {
    const m = await panelWithModes();
    expect(titleIcon(m)).toBe('ion:sparkles-outline');
    keepMode('browser', localStorage);
    m.both.newConversation();
    await flush();
    expect(titleIcon(m)).toBe('lucide:bot');
  });

  it('where the browser’s mode is the only one, the icon of its title is the assistant’s sparkles, not the robot', async () => {
    const only: AssistantBrowser = { ...BROWSER, only: true };
    const alone = assistantWith(post, memoryStorage(), memoryStorage(), { browser: browserTurns(only, { storage: localStorage, post }) });
    installAssistant(alone);
    alone.setOpen(true);
    const m = await panel({ open: false, config: { browser: only } });
    await flush();
    expect([alone.state.thread.mode, titleIcon(m)]).toEqual(['browser', 'ion:sparkles-outline']);
  });

  it("hands the page's client to the assistant, for the turns of the browser mode", async () => {
    keepMode('browser', localStorage);
    const m = await panelWithModes();
    await m.both.ask('Hola');
    expect(context).toHaveBeenCalledWith(m.client);
  });
});
