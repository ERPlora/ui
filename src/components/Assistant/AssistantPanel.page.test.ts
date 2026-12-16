import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { answer, assistant, panel, script, setUpPanel, tearDownPanel } from './__tests__/assistant-panel';
import { flush, memoryStorage } from './__tests__/mount-assistant';
import { asks, openPage, PROPOSE, proposeTool } from './__tests__/page-tools';
import { type AssistantPageReceipt, pageReply } from './pageReply';
import { createAssistant, installAssistant } from './state';
import { type AssistantPageContext, useAssistantPageContext } from './useAssistantPageContext';

beforeEach(setUpPanel);
afterEach(tearDownPanel);

const MAIL: AssistantPageContext = { icon: 'ion:mail-outline', title: 'Cena de empresa, 12 personas', subtitle: 'Lucía Ferrer' };
const REVIEWED: AssistantPageReceipt = {
  icon: 'ion:search-outline',
  key: 'host.reviewed',
  values: { name: 'Lucía Ferrer' },
  links: [
    { title: 'Ajustes del negocio', date: '2025-12-18', path: '/settings' },
    { title: 'Clientes', date: '2026-06-24', path: '/customer/customers' },
  ],
};
const WRITES = () => pageReply({ answer: 'Written.', receipt: REVIEWED, seeOnPage: 'host.seeDraft' });

/** A screen narrower than 768 px: the panel covers it. */
function onAPhone(): void {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
}

/** A page that declares what it has open while it is mounted. */
function openScreen(context: AssistantPageContext | null) {
  const open = ref(context);
  const page = mount(defineComponent({ setup: () => (useAssistantPageContext(open), () => h('div')) }));
  return { open, page };
}

/** The person asks something a page tool answers with `run`, and the model then says `text`. */
async function askThePage(m: Awaited<ReturnType<typeof panel>>, run = WRITES, text = 'He dejado el borrador en la respuesta.') {
  openPage(proposeTool(run));
  script.push(asks(PROPOSE), answer(text));
  await assistant.ask('Contéstale que sí');
  for (let i = 0; i < 3; i += 1) await flush();
  return m;
}

describe('AssistantPanel and the open page', () => {
  it('says under its header what the page has open, and nothing once it is closed', async () => {
    const { open, page } = openScreen(MAIL);
    const m = await panel();
    const line = () => m.wrapper.find('[data-testid="assistant-page-context"]');
    expect(line().text()).toBe('Cena de empresa, 12 personas · Lucía Ferrer');
    expect(line().element.previousElementSibling?.classList.contains('assistant-head')).toBe(true);
    open.value = { icon: 'ion:create-outline', title: 'Correo nuevo' };
    await flush();
    expect(line().text()).toBe('Correo nuevo');
    page.unmount();
    await flush();
    expect(line().exists()).toBe(false);
  });

  it('starts an empty conversation with the page’s question and its suggestion, which asks it', async () => {
    openScreen({ ...MAIL, prompt: '¿Qué quieres responder?', suggestion: 'Contesta que lo miramos y le decimos algo hoy' });
    const m = await panel({ slots: { empty: () => h('p', { 'data-testid': 'host-empty' }, 'Hola') } });
    const start = m.wrapper.find('[data-testid="assistant-empty"]');
    expect(start.text()).toContain('¿Qué quieres responder?');
    expect(m.wrapper.find('[data-testid="host-empty"]').exists()).toBe(false);
    script.push(answer('Hecho.'));
    await start.find('[data-testid="assistant-shortcut"]').trigger('click');
    for (let i = 0; i < 3; i += 1) await flush();
    expect(assistant.state.thread.bubbles[0].text).toBe('Contesta que lo miramos y le decimos algo hoy');
  });

  it('keeps the host’s empty conversation when the page says no question', async () => {
    openScreen(MAIL);
    const m = await panel({ slots: { empty: () => h('p', { 'data-testid': 'host-empty' }, 'Hola') } });
    expect(m.wrapper.find('[data-testid="host-empty"]').exists()).toBe(true);
  });

  it('puts the page’s words in the box while it declares them, and its own otherwise', async () => {
    const { open } = openScreen({ ...MAIL, placeholder: 'Dime qué quieres responder' });
    const m = await panel();
    const box = () => m.wrapper.find('[data-testid="assistant-input"]');
    expect(box().attributes('label') ?? box().html()).toContain('Dime qué quieres responder');
    open.value = { ...MAIL, placeholder: 'Pide un ajuste' };
    await flush();
    expect(box().html()).toContain('Pide un ajuste');
    open.value = MAIL;
    await flush();
    expect(box().html()).not.toContain('Pide un ajuste');
  });

  it('with nothing declared it has no line', async () => {
    const m = await panel();
    expect(m.wrapper.find('[data-testid="assistant-page-context"]').exists()).toBe(false);
  });

  it('shows the receipt of a page tool under its answer, and a link opens its screen beside the docked panel', async () => {
    const m = await askThePage(await panel());
    const row = m.wrapper.findAll('[data-testid="assistant-answer"]').at(-1)!;
    const toggle = row.get('[data-testid="assistant-page-receipt-toggle"]');
    expect(toggle.text()).toBe('He revisado 2 conversaciones anteriores con Lucía Ferrer');
    await toggle.trigger('click');
    await row.findAll('[data-testid="assistant-page-receipt-link"]')[1].trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/customer/customers');
    expect(assistant.state.open).toBe(true);
  });

  it('on a phone, a link of the receipt closes the panel to show its screen', async () => {
    onAPhone();
    const m = await askThePage(await panel());
    await m.wrapper.get('[data-testid="assistant-page-receipt-toggle"]').trigger('click');
    await m.wrapper.findAll('[data-testid="assistant-page-receipt-link"]')[0].trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/settings');
    expect(assistant.state.open).toBe(false);
  });

  it('on a phone, the action the page tool names closes the panel, and reopened the conversation goes on', async () => {
    onAPhone();
    const m = await askThePage(await panel());
    const see = m.wrapper.get('[data-testid="assistant-see-on-page"]');
    expect(see.text()).toBe('Ver el borrador');
    expect(m.wrapper.findAll('[data-testid="assistant-answer"]').at(-1)!.find('[data-testid="assistant-see-on-page"]').exists()).toBe(true);
    await see.trigger('click');
    expect(assistant.state.open).toBe(false);
    assistant.setOpen(true);
    await flush();
    expect(m.wrapper.findAll('[data-testid="assistant-bubble-user"]').map((bubble) => bubble.text())).toEqual(['Contéstale que sí']);
    expect(m.wrapper.get('[data-testid="assistant-see-on-page"]').text()).toBe('Ver el borrador');
  });

  it('waits for the answer to end before offering it', async () => {
    onAPhone();
    let release = () => {};
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    const rounds = [asks(PROPOSE), answer('He dejado el borrador.')];
    const own = createAssistant({
      storage: memoryStorage(),
      post: async (_body, options) => {
        const frames = rounds.shift() ?? [];
        if (rounds.length === 0) await answered;
        for (const frame of frames) options.onFrame(frame);
      },
    });
    installAssistant(own);
    openPage(proposeTool(WRITES));
    const m = await panel({ open: false });
    own.setOpen(true);
    const turn = own.ask('Contéstale que sí');
    for (let i = 0; i < 3; i += 1) await flush();
    expect(m.wrapper.find('[data-testid="assistant-page-receipt"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="assistant-see-on-page"]').exists()).toBe(false);
    release();
    await turn;
    await flush();
    expect(m.wrapper.find('[data-testid="assistant-see-on-page"]').exists()).toBe(true);
  });

  it('offers it only under the last answer', async () => {
    onAPhone();
    const m = await askThePage(await panel());
    await askThePage(m, WRITES, 'Lo he acortado.');
    const answers = m.wrapper.findAll('[data-testid="assistant-answer"]');
    expect(m.wrapper.findAll('[data-testid="assistant-see-on-page"]')).toHaveLength(1);
    expect(answers.at(-1)!.find('[data-testid="assistant-see-on-page"]').exists()).toBe(true);
  });

  it('is not offered beside the docked panel, where the page is already in sight', async () => {
    const m = await askThePage(await panel());
    expect(m.wrapper.find('[data-testid="assistant-see-on-page"]').exists()).toBe(false);
  });

  it('is not offered after an answer whose page tool named none', async () => {
    onAPhone();
    const m = await askThePage(await panel(), () => pageReply({ answer: 'Read.' }));
    expect(m.wrapper.find('[data-testid="assistant-see-on-page"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="assistant-page-receipt"]').exists()).toBe(false);
  });
});
