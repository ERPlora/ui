import { describe, expect, it } from 'vitest';

import { mountAssistant } from './__tests__/mount-assistant';
import AssistantPageReceipt from './AssistantPageReceipt.vue';
import type { AssistantPageReceipt as Receipt } from './pageReply';

const REVIEWED: Receipt = {
  icon: 'ion:search-outline',
  key: 'host.reviewed',
  values: { name: 'Lucía Ferrer' },
  links: [
    { title: 'Cena de Navidad del equipo', date: '2025-12-18', path: '/email_inbox/inbox/1', icon: 'ion:mail-outline' },
    { title: 'Comida de verano', date: '2026-06-24', path: '/email_inbox/inbox/2' },
  ],
};
const SERVED = new Set(['/email_inbox/inbox/1', '/email_inbox/inbox/2']);
/** The icon an `ion-icon` paints: Vue sets it as a property once Ionic has defined the element. */
const iconName = (icon: { element: Element; attributes: (name: string) => string | undefined }) =>
  (icon.element as Element & { name?: string }).name ?? icon.attributes('name');

async function receipt(given: Receipt = REVIEWED, locale: 'en' | 'es' = 'es') {
  const m = await mountAssistant(AssistantPageReceipt, {
    locale,
    props: { receipt: given, screenExists: (path: string) => SERVED.has(path) },
  });
  const toggle = () => m.wrapper.get('[data-testid="assistant-page-receipt-toggle"]');
  const links = () => m.wrapper.findAll('[data-testid="assistant-page-receipt-link"]');
  return { ...m, toggle, links };
}

describe('AssistantPageReceipt', () => {
  it('is one folded line: its icon, the host sentence with how many links and its values', async () => {
    const { toggle, links } = await receipt();
    expect(toggle().text()).toBe('He revisado 2 conversaciones anteriores con Lucía Ferrer');
    expect(toggle().element.tagName).toBe('BUTTON');
    expect(toggle().attributes('aria-expanded')).toBe('false');
    expect(toggle().findAll('ion-icon').map(iconName)).toEqual(['search-outline', 'chevron-down-outline']);
    expect(links()).toHaveLength(0);
  });

  it('says one link in the singular', async () => {
    const { toggle } = await receipt({ ...REVIEWED, links: REVIEWED.links!.slice(0, 1) });
    expect(toggle().text()).toBe('He revisado 1 conversación anterior con Lucía Ferrer');
  });

  it('unfolds the list of its links, each with its title and its day, and folds it again', async () => {
    const { toggle, links, wrapper } = await receipt();
    await toggle().trigger('click');
    expect(toggle().attributes('aria-expanded')).toBe('true');
    expect(iconName(toggle().findAll('ion-icon').at(-1)!)).toBe('chevron-up-outline');
    expect(toggle().attributes('aria-controls')).toBe(wrapper.get('[data-testid="assistant-page-receipt-links"]').attributes('id'));
    expect(links().map((link) => link.text())).toEqual(['Cena de Navidad del equipo 18 dic 2025', 'Comida de verano 24 jun 2026']);
    expect(iconName(links()[0].get('ion-icon'))).toBe('mail-outline');
    expect(links()[1].find('ion-icon').exists()).toBe(false);
    await toggle().trigger('click');
    expect(links()).toHaveLength(0);
  });

  it('says the days in the language of the screen', async () => {
    const { toggle, links } = await receipt(REVIEWED, 'en');
    await toggle().trigger('click');
    expect(toggle().text()).toBe('I reviewed 2 earlier conversations with Lucía Ferrer');
    expect(links()[0].text()).toBe('Cena de Navidad del equipo Dec 18, 2025');
  });

  it('a link opens its screen through the panel, never by itself', async () => {
    const { toggle, links, wrapper } = await receipt();
    await toggle().trigger('click');
    const link = links()[1];
    expect(link.element.tagName).toBe('A');
    expect(link.attributes('href')).toBe('/email_inbox/inbox/2');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.element.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(wrapper.emitted('go')).toEqual([['/email_inbox/inbox/2']]);
  });

  it('a link to a screen the app does not serve is its text, with no way to open it', async () => {
    const { toggle, links, wrapper } = await receipt({ ...REVIEWED, links: [{ title: 'Antigua', path: '/gone' }] });
    await toggle().trigger('click');
    expect(links()[0].element.tagName).toBe('SPAN');
    expect(links()[0].text()).toBe('Antigua');
    await links()[0].trigger('click');
    expect(wrapper.emitted('go')).toBeUndefined();
  });

  it('without links it is a plain line, with nothing to unfold', async () => {
    const m = await mountAssistant(AssistantPageReceipt, {
      locale: 'es',
      props: { receipt: { icon: 'ion:search-outline', key: 'host.reviewed', values: { name: 'Lucía Ferrer' } }, screenExists: () => true },
    });
    expect(m.wrapper.find('button').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="assistant-page-receipt"]').text()).toBe('He revisado 0 conversaciones anteriores con Lucía Ferrer');
  });
});
