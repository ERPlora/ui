// ReorderList: a strip of rows a person puts in order by dragging the handle or with «Move up» / «Move down»
// (the till's categories, a menu's courses). It only says the new order (`reorder`, the whole list of ids); the
// page keeps it and paints it back, so a refused save leaves the order the page holds. The first row's «up» and
// the last row's «down» wait, disabled, and the whole strip locks while a save is in flight.
import { join } from 'node:path';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { componentCss, declaration } from '../__tests__/themeContrast';
import ReorderList from './ReorderList.vue';

type Control = HTMLElement & { disabled?: boolean };

const ITEMS = [
  { id: 'a', label: 'Drinks' },
  { id: 'b', label: 'Wines' },
  { id: 'c', label: 'Food' },
];

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await flushPromises();
  }
}

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const wrapper = mount(ReorderList, {
    props: { items: ITEMS, testid: 'rl', ...props },
    global: { plugins: [createShellI18n({ locale })] },
    attachTo: document.body,
  });
  await settle();
  const find = (id: string) => wrapper.find(`[data-testid="rl-${id}"]`);
  const click = async (id: string) => {
    find(id).element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
  };
  /** What a screen reader names an arrow by: Ionic moves its `aria-label` onto the button in its shadow. */
  const named = (id: string) => find(id).element.shadowRoot?.querySelector('button')?.getAttribute('aria-label');
  /** Ionic's own drag, as the reorder group fires it: the row is put back and the page paints the new order. */
  const drag = async (from: number, to: number) => {
    const complete = vi.fn();
    wrapper.find('[data-testid="rl"]').element.dispatchEvent(new CustomEvent('ionItemReorder', { detail: { from, to, complete } }));
    await settle();
    return complete;
  };
  const labels = () => wrapper.findAll('[data-testid^="rl-label-"]').map((row) => row.text());
  return { wrapper, find, click, named, drag, labels };
}

const disabled = (el: Element) => (el as Control).disabled;

describe('ReorderList', () => {
  it('paints a row per item in the order given, the first «up» and the last «down» waiting', async () => {
    const m = await setup();
    expect(m.labels()).toEqual(['Drinks', 'Wines', 'Food']);
    expect([disabled(m.find('up-a').element), disabled(m.find('down-a').element)]).toEqual([true, false]);
    expect([disabled(m.find('up-c').element), disabled(m.find('down-c').element)]).toEqual([false, true]);
  });

  it('«down» and «up» say the whole new order at once', async () => {
    const m = await setup();
    await m.click('down-a');
    await m.click('up-c');
    expect(m.wrapper.emitted('reorder')).toEqual([[['b', 'a', 'c']], [['a', 'c', 'b']]]);
  });

  it('dragging the handle says the order it was dropped in, and lets Ionic put the row back', async () => {
    const m = await setup();
    const complete = await m.drag(2, 0);
    expect(complete).toHaveBeenCalledWith(false);
    expect(m.wrapper.emitted('reorder')).toEqual([[['c', 'a', 'b']]]);
  });

  it('a drag that goes nowhere says nothing', async () => {
    const m = await setup();
    await m.drag(1, 1);
    expect(m.wrapper.emitted('reorder')).toBeUndefined();
  });

  it('names the handle and the arrows for a screen reader, in English', async () => {
    const m = await setup();
    expect(m.find('drag-a').attributes('aria-label')).toBe('Drag to reorder');
    expect([m.named('up-a'), m.named('down-a')]).toEqual(['Move up', 'Move down']);
  });

  it('speaks Spanish, and the page may name the handle and the arrows', async () => {
    const es = await setup({}, 'es');
    expect(es.find('drag-a').attributes('aria-label')).toBe('Arrastra para ordenar');
    expect([es.named('up-a'), es.named('down-a')]).toEqual(['Subir', 'Bajar']);
    const named = await setup({ dragLabel: 'Drag a category', upLabel: 'Up a category', downLabel: 'Down a category' });
    expect(named.find('drag-a').attributes('aria-label')).toBe('Drag a category');
    expect([named.named('up-a'), named.named('down-a')]).toEqual(['Up a category', 'Down a category']);
  });

  it('locks every arrow while a save is in flight', async () => {
    const m = await setup({ disabled: true });
    expect([disabled(m.find('up-b').element), disabled(m.find('down-b').element)]).toEqual([true, true]);
    await m.click('down-b');
    expect(m.wrapper.emitted('reorder')).toBeUndefined();
  });

  it('paints the order the page keeps once it applies a move', async () => {
    const m = await setup();
    await m.click('down-a');
    await m.wrapper.setProps({ items: [{ id: 'b', label: 'Wines' }, { id: 'a', label: 'Drinks' }, { id: 'c', label: 'Food' }] });
    expect(m.labels()).toEqual(['Wines', 'Drinks', 'Food']);
    expect([disabled(m.find('up-b').element), disabled(m.find('down-c').element)]).toEqual([true, true]);
  });

  it('a row moved tells the form around it that something changed, as a typed field does', async () => {
    const s = await setup();
    let heard = 0;
    s.wrapper.element.parentElement!.addEventListener('input', () => (heard += 1));
    await s.click('down-a');
    await s.drag(0, 2);
    expect(heard).toBe(2);
    await s.drag(1, 1);
    expect(heard).toBe(2);
  });

  it('a name longer than the strip wraps in its row: the column of rows never grows past the strip', () => {
    const css = componentCss(join(__dirname, 'ReorderList.vue'));
    expect(declaration(css, '.ep-reorder', 'grid-template-columns')).toBe('minmax(0, 1fr)');
    expect(declaration(css, '.ep-reorder__label', 'min-width')).toBe('0');
  });
});
