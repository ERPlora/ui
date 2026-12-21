// A component that fits the table's columns to its box with `useColumnFit` and paints what it decided in attributes of
// its root, for the tests of the fit to read. happy-dom lays nothing out: a test says how wide the box is (`box.width`).
import { mount } from '@vue/test-utils';
import { vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref } from 'vue';

import { mockResizeObserver } from '../../../testing/dataTable';

import { keepsTextWhole } from '../cellTypes';
import type { ColumnPlacement } from '../columnFit';
import type { ActionsWidths } from '../rowActions';
import type { DataTableColumn } from '../types';
import { useColumnFit } from '../useColumnFit';

// Every data column is 5rem (80px at 16px), the identity 8rem (128px), and the fixed cells 52px.
export const COLUMNS: DataTableColumn<object>[] = [
  { key: 'name', label: 'Name', minWidth: '8rem' },
  { key: 'sku', label: 'SKU', minWidth: '5rem', priority: 1 },
  { key: 'price', label: 'Price', minWidth: '5rem', priority: 2 },
  { key: 'notes', label: 'Notes', minWidth: '5rem', priority: 3 },
];
export const ALL = 128 + 3 * 80 + 52;

/** The box the rows have, as wide as the test says, and what tells the fit it changed. */
export const box: { width: number; observers: { fire: () => void } } = { width: 0, observers: { fire: () => {} } };

/** Lays the box out at `box.width` from now on, and reports when the test resizes it. */
export function layOut(): void {
  box.observers = mockResizeObserver();
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
}

/** Every word and every box measure 8px a character; each box starts at its cell's left edge, so nothing stands
 *  beside the lines of its text. */
export function measureText(): void {
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { width: (this.textContent ?? '').length * 8, left: 0 } as DOMRect;
  });
}

/** The controls of the row actions cell, side by side, in px: with the row's buttons, and folded into «⋮». */
export type Cells = { buttons: number[]; folded: number[] };

/** One row actions cell as the table paints it, in the state the fit asks for: 8px of padding on each side and 4px
 *  between its controls (happy-dom does not expand the `gap` shorthand a browser does). Like the table's, a folded
 *  cell holds other buttons than an unfolded one. */
function actionsRow(widths: readonly number[], folded: boolean) {
  const strip = h('div', { style: 'display: flex; column-gap: 4px' }, widths.map((w, i) => h('button', { key: `${folded}-${i}`, 'data-w': w })));
  return h('table', [h('tbody', [h('tr', { class: 'data-table__row' }, [h('td', { class: 'data-table__cell--actions', style: 'padding: 0 8px' }, [strip])])])]);
}

/** The first cell of each row, painted with no padding: its text is 8px a character (happy-dom lays nothing out). */
function names(texts: readonly string[]) {
  const rows = texts.map((text) => h('tr', { class: 'data-table__row' }, [h('th', { 'data-column': 'name' }, [h('div', text)])]));
  return rows.length ? [h('table', [h('tbody', rows)])] : [];
}

/** Rows of cells by column key, painted with no padding (happy-dom lays nothing out). A column whose text is never cut
 *  (`whole`: a figure, a day with its time) paints it as the table does: on one line, in a cell the row marks. */
function valueRows(rows: readonly Record<string, string>[], whole: ReadonlySet<string>) {
  const cell = (key: string, text: string) =>
    whole.has(key)
      ? h('td', { class: 'data-table__cell data-table__cell--whole', 'data-column': key }, [h('div', [h('span', { class: 'data-table__text', style: 'white-space: nowrap' }, text)])])
      : h('td', { 'data-column': key }, [h('div', [h('span', { class: 'data-table__text' }, text)])]);
  const cells = (row: Record<string, string>) => Object.entries(row).map(([key, text]) => cell(key, text));
  return rows.length ? [h('table', [h('tbody', rows.map((row) => h('tr', cells(row))))])] : [];
}

export const Host = defineComponent({
  props: {
    columns: { type: Array as PropType<DataTableColumn<object>[]>, default: () => COLUMNS },
    placements: { type: Object as PropType<Record<string, ColumnPlacement>>, default: () => ({}) },
    fixed: { type: Number, default: 52 },
    actions: { type: Object as PropType<ActionsWidths | null>, default: null },
    cells: { type: Object as PropType<Cells | null>, default: null },
    names: { type: Array as PropType<string[]>, default: () => [] },
    values: { type: Array as PropType<Record<string, string>[]>, default: () => [] },
  },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const { fit, actionsPx, actionsFolded, widths, tight } = useColumnFit({
      box: () => box.value,
      columns: () => props.columns,
      placements: () => props.placements,
      fixedPx: () => props.fixed,
      actions: () => props.actions,
    });
    return () =>
      h(
        'div',
        { ref: box, 'data-fit': JSON.stringify(fit.value), 'data-actions-px': actionsPx.value, 'data-folded': String(actionsFolded.value), 'data-widths': JSON.stringify(widths.value), 'data-tight': JSON.stringify([...tight.value]) },
        [
          ...(props.cells ? [actionsRow(actionsFolded.value ? props.cells.folded : props.cells.buttons, actionsFolded.value)] : []),
          ...names(props.names),
          ...valueRows(props.values, new Set(props.columns.filter(keepsTextWhole).map((column) => column.key))),
        ],
      );
  },
});

/** Mounts the host and lets it measure its box, as it does once the box is on the page. */
export async function mounted(props: Record<string, unknown> = {}, { onPage = false } = {}): Promise<ReturnType<typeof mount>> {
  // happy-dom computes styles (a figure's `white-space`) only for what is on the page.
  const wrapper = mount(Host, { props, ...(onPage ? { attachTo: document.body } : {}) });
  await nextTick();
  await nextTick();
  return wrapper;
}

export function fitOf(wrapper: ReturnType<typeof mount>): { shown: string[]; hidden: string[] } {
  return JSON.parse(wrapper.attributes('data-fit') ?? '{}');
}

export async function resize(to: number): Promise<void> {
  box.width = to;
  box.observers.fire();
  await nextTick();
  await nextTick();
}
