import { defineComponent, h, provide } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import { TOPBAR_MENU_KEY } from '../../shell/topbar-menu';
import { accessibleName, configure, flush, memoryStorage, mountAssistant, OWNER } from './__tests__/mount-assistant';
import AssistantButton from './AssistantButton.vue';
import { browserTurns, MODE_KEY } from './browserMode';
import { type AssistantBrowser, configureAssistant } from './config';
import { type Assistant, createAssistant, installAssistant } from './state';

const BROWSER: AssistantBrowser = { turnUrl: '/turn', context: async () => ({ instructions: '', index: '', operations: [] }), tools: () => [] };

let assistant: Assistant;

/** Attached, `ion-button` moves its `aria-*` to the native button of its shadow root, as in a browser, and follows
 *  only `aria-checked`, `aria-label` and `aria-pressed` afterwards: a toggle says its state with `aria-pressed`. */
const pressed = (element: Element) =>
  element.shadowRoot?.querySelector('button')?.getAttribute('aria-pressed') ?? element.getAttribute('aria-pressed');

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  assistant = createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined });
  installAssistant(assistant);
  configure();
});

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('AssistantButton', () => {
  it('opens and closes the panel, named «Asistente», pressed while it is open', async () => {
    const { wrapper } = await mountAssistant(AssistantButton, { locale: 'es' });
    const button = wrapper.get('[data-testid="assistant-button"]');
    expect(accessibleName(button.element)).toBe('Asistente');
    expect(pressed(button.element)).toBe('false');
    await button.trigger('click');
    await flush();
    expect(assistant.state.open).toBe(true);
    expect(pressed(wrapper.get('[data-testid="assistant-button"]').element)).toBe('true');
    await wrapper.get('[data-testid="assistant-button"]').trigger('click');
    expect(assistant.state.open).toBe(false);
  });

  // In the menu the panel waits for the menu to go: opened at once, it lost the keyboard to the menu's focus trap.
  it('listed in the bar «⋮» of a phone: a row with its label, that opens the panel once the menu has gone', async () => {
    let afterClose: (() => void) | undefined;
    const InMenu = defineComponent({
      setup() {
        provide(TOPBAR_MENU_KEY, { closeThen: (action: () => void) => (afterClose = action) });
        return () => h(AssistantButton);
      },
    });
    const { wrapper } = await mountAssistant(InMenu, { locale: 'es' });
    const row = wrapper.get('[data-testid="assistant-button"]');
    expect(row.text()).toBe('Asistente');
    expect(row.getComponent(HubIcon).attributes('slot')).toBe('start');
    await row.trigger('click');
    expect(assistant.state.open).toBe(false);
    afterClose?.();
    expect(assistant.state.open).toBe(true);
  });

  it('in the bar itself, the sparkles alone', async () => {
    const { wrapper } = await mountAssistant(AssistantButton);
    const button = wrapper.get('[data-testid="assistant-button"]');
    expect(button.text()).toBe('');
    expect(button.getComponent(HubIcon).attributes('slot')).toBe('icon-only');
  });

  it('not there for a person the host does not let use the assistant', async () => {
    const { wrapper } = await mountAssistant(AssistantButton, { session: { ...OWNER, permissions: ['demo.view'] } });
    expect(wrapper.find('[data-testid="assistant-button"]').exists()).toBe(false);
  });

  it('a host that says nothing of who uses it: whoever is signed in', async () => {
    configure({ canUse: undefined });
    const { wrapper } = await mountAssistant(AssistantButton, { session: { ...OWNER, permissions: [] } });
    expect(wrapper.find('[data-testid="assistant-button"]').exists()).toBe(true);
  });
});

/** The bar of a host with a button for each mode; `host` is what it configures of the second one. */
async function bar(locale: 'en' | 'es' = 'es', host: { browser?: AssistantBrowser } = { browser: BROWSER }) {
  const { browser } = host;
  configure(host);
  assistant = createAssistant({
    storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined,
    browser: browser && browserTurns(browser, { storage: localStorage, post: async () => undefined }),
  });
  installAssistant(assistant);
  assistant.forUser('u1');
  const Bar = defineComponent(() => () => [h(AssistantButton, { mode: 'server' }), h(AssistantButton, { mode: 'browser' })]);
  const { wrapper } = await mountAssistant(Bar, { locale });
  const server = () => wrapper.find('[data-testid="assistant-button"]');
  const robot = () => wrapper.find('[data-testid="assistant-button-browser"]');
  const press = async (button: () => ReturnType<typeof server>) => {
    await button().trigger('click');
    await flush();
  };
  const state = () => ({ open: assistant.state.open, mode: assistant.state.thread.mode, pressed: [server, robot].map((button) => pressed(button().element)) });
  return { wrapper, server, robot, press, state };
}

describe('AssistantButton: one for each mode', () => {
  it.each([
    ['es', 'Asistente', 'Asistente (API)'],
    ['en', 'Assistant', 'Assistant (API)'],
  ] as const)('each says its mode with its icon, its accessible name and its title, whatever conversation is open (%s)', async (locale, ...names) => {
    const { server, robot, press } = await bar(locale);
    const says = () =>
      [server(), robot()].map((button) => [accessibleName(button.element), button.attributes('title'), button.text(), button.getComponent(HubIcon).props('name')]);
    const expected = [[names[0], names[0], '', 'ion:sparkles-outline'], [names[1], names[1], '', 'lucide:bot']];
    expect(says()).toEqual(expected);
    await press(robot);
    expect(says()).toEqual(expected);
  });

  it('opens the assistant in its mode, closes it on a second press, and only the one of the open conversation is pressed', async () => {
    const { server, robot, press, state } = await bar();
    await press(robot);
    expect(state()).toEqual({ open: true, mode: 'browser', pressed: ['false', 'true'] });
    await press(robot);
    expect(state()).toEqual({ open: false, mode: 'browser', pressed: ['false', 'false'] });
    await press(server);
    expect(state()).toEqual({ open: true, mode: 'server', pressed: ['true', 'false'] });
  });

  it('with the panel open in the other mode, starts a new conversation in its own and leaves the panel open', async () => {
    const { robot, server, press, state } = await bar();
    await press(server);
    await assistant.ask('Hola');
    expect(assistant.state.thread.bubbles).not.toHaveLength(0);
    await press(robot);
    expect(state()).toEqual({ open: true, mode: 'browser', pressed: ['false', 'true'] });
    expect(assistant.state.thread.bubbles).toHaveLength(0);
  });

  it('opening the conversation of its own mode keeps it, and the next one is of that mode too', async () => {
    const { server, press } = await bar();
    await assistant.ask('Hola');
    localStorage.setItem(MODE_KEY, 'browser');
    await press(server);
    expect(assistant.state.thread.bubbles).toHaveLength(2);
    assistant.newConversation();
    expect(assistant.state.thread.mode).toBe('server');
  });

  it.each([
    ['es', 'Asistente'],
    ['en', 'Assistant'],
  ] as const)('where the browser’s is the only mode, it is the one button, the assistant with its sparkles (%s)', async (locale, name) => {
    const { wrapper, press } = await bar(locale, { browser: { ...BROWSER, only: true } });
    const buttons = wrapper.findAll('ion-button');
    expect(buttons.map((button) => button.attributes('data-testid'))).toEqual(['assistant-button']);
    const [only] = buttons;
    expect([accessibleName(only.element), only.attributes('title'), only.text(), only.getComponent(HubIcon).props('name')]).toEqual([name, name, '', 'ion:sparkles-outline']);
    await press(() => wrapper.find('[data-testid="assistant-button"]'));
    expect([assistant.state.open, assistant.state.thread.mode]).toEqual([true, 'browser']);
  });

  it('a host without the browser mode: that button is not there, and the other one opens and closes as always', async () => {
    const { server, robot, press } = await bar('es', {});
    expect(robot().exists()).toBe(false);
    await press(server);
    expect(assistant.state.open).toBe(true);
    await press(server);
    expect(assistant.state.open).toBe(false);
  });
});
