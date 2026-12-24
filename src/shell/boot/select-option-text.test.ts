import { IonSelect, IonSelectOption } from '@ionic/vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';

import { createShellI18n } from '../i18n';
import { repaintSelectsWhenOptionTextChanges } from './select-option-text';

const MESSAGES = {
  en: { order: { updated: 'Last touched', name: 'By name' } },
  es: { order: { updated: 'Últimas tocadas primero', name: 'Por nombre' } },
};

let release: (() => void) | undefined;
let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  release?.();
  release = undefined;
});

/** The text the select paints for its chosen option, inside its shadow root: what the person reads. */
function shownText(select: Element): string | undefined {
  return select.shadowRoot?.querySelector('.select-text')?.textContent?.trim();
}

/** A list's order, as the Automations list has it: a select whose chosen option is a translated text, painted. */
async function mountOrder(locale: 'en' | 'es', text: string) {
  const i18n = createShellI18n({ locale, messages: MESSAGES });
  const Order = defineComponent({
    setup: () => () =>
      h(IonSelect, { value: 'updated', 'aria-label': 'Order', interface: 'popover' }, () => [
        h(IonSelectOption, { value: 'updated' }, () => i18n.global.t('order.updated')),
        h(IonSelectOption, { value: 'name' }, () => i18n.global.t('order.name')),
      ]),
  });
  wrapper = mount(Order, { global: { plugins: [i18n] }, attachTo: document.body });
  const select = wrapper.element as HTMLElement;
  await expect.poll(() => shownText(select)).toBe(text);
  // Ionic paints once more after loading: what follows must not ride on that paint.
  await new Promise((settled) => setTimeout(settled, 50));
  return { i18n, select };
}

describe('repaintSelectsWhenOptionTextChanges', () => {
  it('a select says its chosen option in the new language when the language changes on the fly, in both directions', async () => {
    release = repaintSelectsWhenOptionTextChanges(document);
    const { i18n, select } = await mountOrder('es', 'Últimas tocadas primero');
    const children = [...select.childNodes];

    i18n.global.locale.value = 'en';
    await expect.poll(() => shownText(select)).toBe('Last touched');

    i18n.global.locale.value = 'es';
    await expect.poll(() => shownText(select)).toBe('Últimas tocadas primero');
    expect([...select.childNodes]).toEqual(children);
  });

  it('a text that changes outside any option leaves the selects alone', async () => {
    release = repaintSelectsWhenOptionTextChanges(document);
    const { select } = await mountOrder('en', 'Last touched');
    const label = document.body.appendChild(document.createElement('p'));
    const text = label.appendChild(document.createTextNode('Before'));
    const touched: MutationRecord[] = [];
    const watcher = new MutationObserver((records) => touched.push(...records));
    watcher.observe(select, { childList: true });

    text.data = 'After';
    await new Promise((settled) => setTimeout(settled, 20));

    watcher.disconnect();
    label.remove();
    expect(touched).toEqual([]);
  });

  it('once released, an option whose text changes no longer makes its select look again', async () => {
    const { select } = await mountOrder('en', 'Last touched');
    repaintSelectsWhenOptionTextChanges(document)();
    const touched: MutationRecord[] = [];
    const watcher = new MutationObserver((records) => touched.push(...records));
    watcher.observe(select, { childList: true });

    const option = select.querySelector('ion-select-option');
    const text = [...(option?.childNodes ?? [])].find((node): node is Text => node.nodeType === Node.TEXT_NODE);
    if (text) text.data = 'Renamed';
    await new Promise((settled) => setTimeout(settled, 20));

    watcher.disconnect();
    expect(text).toBeDefined();
    expect(touched).toEqual([]);
  });
});
