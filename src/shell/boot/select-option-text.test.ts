import { IonSelect, IonSelectOption } from '@ionic/vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';

import { createShellI18n } from '../i18n';
import { repaintSelectsWhenTheirWordsChange } from './select-option-text';

const MESSAGES = {
  en: { order: { label: 'Order', updated: 'Last touched', name: 'By name' } },
  es: { order: { label: 'Orden', updated: 'Últimas tocadas primero', name: 'Por nombre' } },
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

/** The name a screen reader hears for the select: the one of the button it draws inside, its name and its choice. */
function heardName(select: Element): string | null | undefined {
  return select.shadowRoot?.querySelector('button')?.getAttribute('aria-label');
}

type ShellI18n = ReturnType<typeof createShellI18n>;

/** A select whose name and options are message keys of `i18n`, mounted and painted with `text` as its choice. */
async function mountSelect(i18n: ShellI18n, name: string, options: [value: string | number, key: string][], text: string) {
  const Select = defineComponent({
    setup: () => () =>
      h(IonSelect, { value: options[0][0], 'aria-label': i18n.global.t(name), interface: 'popover' }, () =>
        options.map(([value, key]) => h(IonSelectOption, { value }, () => i18n.global.t(key))),
      ),
  });
  wrapper = mount(Select, { global: { plugins: [i18n] }, attachTo: document.body });
  const select = wrapper.element as HTMLElement;
  await expect.poll(() => shownText(select)).toBe(text);
  // Ionic paints once more after loading: what follows must not ride on that paint.
  await new Promise((settled) => setTimeout(settled, 50));
  return select;
}

/** A list's order, as the Automations list has it: a select whose name and chosen option are translated texts. */
async function mountOrder(locale: 'en' | 'es', text: string) {
  const i18n = createShellI18n({ locale, messages: MESSAGES });
  const order: [string, string][] = [['updated', 'order.updated'], ['name', 'order.name']];
  return { i18n, select: await mountSelect(i18n, 'order.label', order, text) };
}

describe('repaintSelectsWhenTheirWordsChange', () => {
  it('a select says its chosen option in the new language when the language changes on the fly, in both directions', async () => {
    release = repaintSelectsWhenTheirWordsChange(document);
    const { i18n, select } = await mountOrder('es', 'Últimas tocadas primero');
    const children = [...select.childNodes];

    i18n.global.locale.value = 'en';
    await expect.poll(() => shownText(select)).toBe('Last touched');

    i18n.global.locale.value = 'es';
    await expect.poll(() => shownText(select)).toBe('Últimas tocadas primero');
    expect([...select.childNodes]).toEqual(children);
  });

  it('a select whose name reads the same in both languages still says its chosen option in the new one', async () => {
    release = repaintSelectsWhenTheirWordsChange(document);
    const messages = {
      en: { zoom: 'Zoom', updated: 'Last touched' },
      es: { zoom: 'Zoom', updated: 'Últimas tocadas primero' },
    };
    const i18n = createShellI18n({ locale: 'es', messages });
    const select = await mountSelect(i18n, 'zoom', [['updated', 'updated']], 'Últimas tocadas primero');

    i18n.global.locale.value = 'en';
    await expect.poll(() => shownText(select)).toBe('Last touched');
    expect(heardName(select)).toBe('Zoom, Last touched');
  });

  it('a select is heard by its name in the new language when the language changes on the fly, in both directions', async () => {
    release = repaintSelectsWhenTheirWordsChange(document);
    const { i18n, select } = await mountOrder('es', 'Últimas tocadas primero');
    expect(heardName(select)).toBe('Orden, Últimas tocadas primero');

    i18n.global.locale.value = 'en';
    await expect.poll(() => heardName(select)).toBe('Order, Last touched');
    // Ionic takes the name off the element it was given on: a screen reader hears it once, from the inner button.
    expect(select.hasAttribute('aria-label')).toBe(false);

    i18n.global.locale.value = 'es';
    await expect.poll(() => heardName(select)).toBe('Orden, Últimas tocadas primero');
    expect(select.hasAttribute('aria-label')).toBe(false);
  });

  it('a select whose chosen option reads the same in both languages is heard by its new name, said twice at once', async () => {
    release = repaintSelectsWhenTheirWordsChange(document);
    const messages = { en: { rows: 'Rows per page', fifty: '50' }, es: { rows: 'Filas por página', fifty: '50' } };
    const i18n = createShellI18n({ locale: 'es', messages });
    const select = await mountSelect(i18n, 'rows', [[50, 'fifty']], '50');
    await expect.poll(() => heardName(select)).toBe('Filas por página, 50');

    i18n.global.locale.value = 'en';
    await expect.poll(() => heardName(select)).toBe('Rows per page, 50');

    // Two names in a row, with nothing else to paint, before the select took the first: the last one stays.
    select.setAttribute('aria-label', 'Rows');
    select.setAttribute('aria-label', 'Page size');
    await expect.poll(() => heardName(select)).toBe('Page size, 50');
    await new Promise((settled) => setTimeout(settled, 50));
    expect(heardName(select)).toBe('Page size, 50');
  });

  it('a text that changes outside any option leaves the selects alone', async () => {
    release = repaintSelectsWhenTheirWordsChange(document);
    const { select } = await mountOrder('en', 'Last touched');
    const label = document.body.appendChild(document.createElement('p'));
    const text = label.appendChild(document.createTextNode('Before'));
    const touched: MutationRecord[] = [];
    const watcher = new MutationObserver((records) => touched.push(...records));
    watcher.observe(select, { childList: true });

    text.data = 'After';
    // A name that changes on anything but a select is the element's own: it keeps it.
    label.setAttribute('aria-label', 'Before');
    label.setAttribute('aria-label', 'After');
    await new Promise((settled) => setTimeout(settled, 20));

    watcher.disconnect();
    expect(label.getAttribute('aria-label')).toBe('After');
    label.remove();
    expect(touched).toEqual([]);
  });

  it('once released, an option whose text or a select whose name changes no longer makes its select look again', async () => {
    const { select } = await mountOrder('en', 'Last touched');
    repaintSelectsWhenTheirWordsChange(document)();
    const touched: MutationRecord[] = [];
    const watcher = new MutationObserver((records) => touched.push(...records));
    watcher.observe(select, { childList: true });

    const option = select.querySelector('ion-select-option');
    const text = [...(option?.childNodes ?? [])].find((node): node is Text => node.nodeType === Node.TEXT_NODE);
    if (text) text.data = 'Renamed';
    select.setAttribute('aria-label', 'Sort');
    await new Promise((settled) => setTimeout(settled, 20));

    watcher.disconnect();
    expect(text).toBeDefined();
    expect(touched).toEqual([]);
    expect(heardName(select)).toBe('Order, Last touched');
  });
});
