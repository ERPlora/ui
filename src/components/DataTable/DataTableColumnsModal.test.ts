import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Component, nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { ionModalStubOf } from '../FormModal/__tests__/ionModalStub';
import Part from './DataTableColumnsModal.vue';
import type { DataTableColumn } from './types';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

type Item = { id: string; name: string; sku: string; price: string };
const MUG: Item = { id: '1', name: 'Mug', sku: 'MUG', price: '5,00 €' };
const COLUMNS: DataTableColumn<Item>[] = [
  { key: 'name', label: 'Name' },
  { key: 'sku', label: 'SKU' },
  { key: 'price', label: 'Price', cell: 'price' },
];

/** The modal mounted and presented, as Ionic presents it on the next tick. */
async function mountModal(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const wrapper = mount(Part as Component, {
    props: { open: true, columns: COLUMNS, shown: [COLUMNS[0], COLUMNS[2]], automatic: true, previewRow: MUG, testid: 'items', ...props },
    slots: { price: '<template #price="{ value }"><b class="own-price">{{ value }}</b></template>' },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  await nextTick();
  return wrapper;
}
type Modal = Awaited<ReturnType<typeof mountModal>>;
/** An Ionic button hands its ARIA over to the native button it draws, once it has loaded. */
const aria = (el: Element, name: string) => el.shadowRoot?.querySelector('button')?.getAttribute(name) ?? el.getAttribute(name);
const checked = (el: Element) => (el as Element & { checked: boolean }).checked;
const pick = (wrapper: Modal, key: string) => wrapper.find(`[data-testid="items-column-${key}"]`);

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('DataTableColumnsModal: where each column goes', () => {
  it('shows nothing while closed', async () => {
    expect((await mountModal({ open: false })).find('.data-table__columns').exists()).toBe(false);
  });

  it('lists every column but the first, each checked in the table and saying where it goes', async () => {
    const wrapper = await mountModal();
    expect(wrapper.find('h2').text()).toBe('Columns');
    expect(wrapper.findAll('ion-checkbox').map((box) => box.text())).toEqual(['SKU', 'Price']);
    expect([checked(pick(wrapper, 'sku').element), checked(pick(wrapper, 'price').element)]).toEqual([false, true]);
    expect(wrapper.findAll('ion-note').map((note) => note.text())).toEqual(['When the row opens', 'In the table']);
  });

  it('a column checked goes in the table and one unchecked under the row', async () => {
    const wrapper = await mountModal();
    pick(wrapper, 'sku').element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: true } }));
    pick(wrapper, 'price').element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    expect(wrapper.emitted('place')).toEqual([
      ['sku', 'table'],
      ['price', 'row'],
    ]);
  });

  it('a column put in the table that does not fit on this screen stays checked and says it waits for the row', async () => {
    const wrapper = await mountModal({ shown: [COLUMNS[0]], choice: { price: 'table' } });
    expect([checked(pick(wrapper, 'sku').element), checked(pick(wrapper, 'price').element)]).toEqual([false, true]);
    expect(wrapper.findAll('ion-note').map((note) => note.text())).toEqual(['When the row opens', 'Does not fit on this screen: shows when the row opens']);
    const spanish = await mountModal({ shown: [COLUMNS[0]], choice: { price: 'table' } }, 'es');
    expect(spanish.findAll('ion-note').map((note) => note.text())).toEqual(['Al abrir la fila', 'No cabe en esta pantalla: se ve al abrir la fila']);
  });

  it('«Automatic» says whether it is on and drops every choice', async () => {
    const wrapper = await mountModal({ automatic: false });
    const automatic = wrapper.find('[data-testid="items-columns-automatic"]');
    expect([automatic.text(), aria(automatic.element, 'aria-pressed')]).toEqual(['Automatic', 'false']);
    await automatic.trigger('click');
    expect(wrapper.emitted('automatic')).toHaveLength(1);
    await wrapper.setProps({ automatic: true });
    await new Promise((resolve) => setTimeout(resolve));
    expect(aria(automatic.element, 'aria-pressed')).toBe('true');
  });

  it('previews the first row with the columns in the table, through their own slots', async () => {
    const preview = (await mountModal()).find('.data-table__preview');
    expect(preview.findAll('thead th').map((th) => th.text())).toEqual(['Name', 'Price']);
    expect(preview.find('tbody th[scope="row"]').text()).toBe('Mug');
    expect(preview.find('.own-price').text()).toBe('5,00 €');
    expect((await mountModal({ previewRow: undefined })).find('.data-table__preview').exists()).toBe(false);
  });

  it('gives a column of the preview the width of its widest word, so no word breaks inside it', async () => {
    // happy-dom lays nothing out: a run of text is 8px a character, and the preview's row is 400px wide.
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
      return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('data-table__preview') ? 400 : 0;
    });
    // 20 letters are 160px, more than the 133px each of three columns gets.
    const wrapper = await mountModal({ previewRow: { ...MUG, name: 'Supercalifragilistic' }, shown: COLUMNS });
    await flushPromises();
    const widths = wrapper.findAll('.data-table__preview col').map((col) => (col.element as HTMLElement).style.width);
    expect(parseFloat(widths[0])).toBeGreaterThanOrEqual(160);
    expect(widths.slice(1)).toEqual(['', '']);
  });

  it('closes with its icon button, named for it, and when Ionic dismisses it', async () => {
    const wrapper = await mountModal();
    const close = wrapper.find('[data-testid="items-columns-close"]');
    expect([aria(close.element, 'aria-label'), close.attributes('title'), close.text()]).toEqual(['Close', 'Close', '']);
    await close.trigger('click');
    ionModalStubOf(wrapper.find('[data-stub="ion-modal"]').element).dismiss('backdrop');
    await nextTick();
    expect(wrapper.emitted('close')).toHaveLength(2);
  });

  it('speaks Spanish', async () => {
    const wrapper = await mountModal({}, 'es');
    expect(wrapper.find('h2').text()).toBe('Columnas');
    expect(wrapper.find('[data-testid="items-columns-automatic"]').text()).toBe('Automático');
    expect(wrapper.findAll('ion-note').map((note) => note.text())).toEqual(['Al abrir la fila', 'En la tabla']);
    expect(wrapper.find('.data-table__columns h3').text()).toBe('Vista previa');
  });
});
