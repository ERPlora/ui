import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import DataTable from './DataTable.vue';
import { PopoverStub } from '../../testing/ionic';
import { byTestId, click, mountTable, settle, text, viewport } from './__tests__/harness';

type Row = Record<string, unknown>;

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const actionCells = (t: ReturnType<typeof mountTable>) =>
  [...t.element.querySelectorAll('tbody > tr.data-table__row > .data-table__cell--actions')] as HTMLElement[];
const buttons = (cell: Element | undefined) => [...(cell?.querySelectorAll('ion-button') ?? [])] as HTMLElement[];
const menuItems = (t: ReturnType<typeof mountTable>) => [...t.element.querySelectorAll('.data-table__row-menu ion-item')] as HTMLElement[];
const itemLabel = (item: HTMLElement) => item.querySelector('ion-label')?.innerHTML.trim();

describe('row actions keep their own label and row', () => {
  const rows = [{ id: '1', total: 100, refunded: 30 }, { id: '2', total: 50, refunded: 0 }];
  const refund = { id: 'refund', label: (row: Row) => `Refund the rest (${Number(row.total) - Number(row.refunded)} €)` };

  it('paints a different label per row', async () => {
    const list = mountTable({ rows, columns: [{ key: 'total', label: 'Total' }], actions: [refund], testid: 'invoice' });
    await settle();
    expect(actionCells(list).map((cell) => text(buttons(cell)[0]))).toEqual(['Refund the rest (70 €)', 'Refund the rest (50 €)']);
  });

  it('names it with that label and the row’s first column, and emits its id with that row', async () => {
    const t = mountTable({ rows, columns: [{ key: 'total', label: 'Total' }], actions: [{ ...refund, icon: 'arrow-undo-outline' }], testid: 'invoice' });
    await settle();
    const second = buttons(actionCells(t)[1])[0];
    expect(second.getAttribute('aria-label')).toBe('Refund the rest (50 €): 50');
    expect(second.getAttribute('title')).toBe('Refund the rest (50 €): 50');
    await click(second);
    expect(t.emitted('action')).toEqual([[{ actionId: 'refund', row: rows[1] }]]);
  });
});

describe('action state and tone', () => {
  const busy = (extra: Row = {}) =>
    mountTable({
      rows: [{ id: '1', name: 'Invoice' }],
      columns: [{ key: 'name', label: 'Name' }],
      testid: 'invoice',
      actions: [{ id: 'sync', label: 'Sync', icon: 'sync-outline', color: 'danger', loading: () => true, ...extra }],
    });

  it('paints from the token; busy, an icon button turns into a spinner, disabled and still named', async () => {
    const t = busy();
    await settle();
    const button = byTestId(t, 'invoice-row-1-sync')[0] as HTMLElement & { disabled?: boolean };
    expect(button.getAttribute('style')).toContain('--color: var(--ion-color-danger, #c5000f)');
    expect(button.disabled).toBe(true);
    expect(button.querySelector('ion-spinner[slot="icon-only"]')).not.toBeNull();
    expect(text(button)).toBe('');
    expect(button.getAttribute('aria-label')).toBe('Sync: Invoice');
  });

  it('busy, a labelled action keeps its text beside the spinner', async () => {
    const t = busy({ showLabel: true });
    await settle();
    const button = byTestId(t, 'invoice-row-1-sync')[0] as HTMLElement;
    expect(button.querySelector('ion-spinner[slot="start"]')).not.toBeNull();
    expect(text(button)).toBe('Sync');
  });

  it('keeps a disabled action disabled in the menu', async () => {
    const t = mountTable({
      rows: [{ id: '1', name: 'Invoice' }],
      columns: [{ key: 'name', label: 'Name' }],
      testid: 'invoice',
      actions: [
        { id: 'open', label: 'Open', pinned: true },
        { id: 'edit', label: 'Edit' },
        { id: 'delete', label: 'Delete', disabled: () => true },
      ],
    });
    await settle();
    await click(byTestId(t, 'invoice-row-1-menu')[0]);
    const item = menuItems(t)[0] as HTMLElement & { disabled?: boolean };
    expect(item.disabled).toBe(true);
    await click(item);
    expect(t.emitted('action')).toBeUndefined();
  });
});

describe('hidden actions leave no phantom controls', () => {
  const rows: Row[] = [{ id: 'issued' }, { id: 'paid' }, { id: 'voided', locked: true }];
  const actions = [
    { id: 'view', label: 'View', pinned: true },
    { id: 'refund', label: (row: Row) => `Refund ${(row.refund as { amount: string }).amount}`, hidden: (row: Row) => !row.refund },
    { id: 'delete', label: 'Delete', hidden: (row: Row) => row.locked === true },
  ];
  const props = { rows, columns: [{ key: 'id', label: 'Invoice' }], actions, testid: 'invoice' };

  it('shows only the actions available to each row', async () => {
    const t = mountTable({ ...props, rows: [{ ...rows[0], refund: { amount: '10 €' } }, rows[1], rows[2]] });
    await settle();
    expect(actionCells(t).map((cell) => buttons(cell).map((button) => button.getAttribute('data-testid')))).toEqual([
      ['invoice-row-issued-view', 'invoice-row-issued-refund', 'invoice-row-issued-menu'],
      ['invoice-row-paid-view', 'invoice-row-paid-delete'],
      ['invoice-row-voided-view'],
    ]);
    expect(t.element.querySelectorAll('[data-slot-for]')).toHaveLength(0);
  });

  it('does not paint an action hidden on every row, and recovers it when a row offers it', async () => {
    const t = mountTable({ ...props, rows: [rows[1]], actions: [actions[0], actions[1]] });
    await settle();
    expect(buttons(actionCells(t)[0])).toHaveLength(1);
    await t.setProps({ rows: [{ ...rows[0], refund: { amount: '10 €' } }] });
    await settle();
    expect(text(byTestId(t, 'invoice-row-issued-refund')[0])).toBe('Refund 10 €');
  });
});

describe('the actions column', () => {
  it('is as wide as the buttons of the row that shows most, «⋮» included, and never leaves for width', async () => {
    const t = mountTable({
      rows: [{ id: '1', name: 'Invoice' }],
      columns: [{ key: 'name', label: 'Name' }],
      actions: [
        { id: 'open', label: 'Open', icon: 'open-outline', pinned: true },
        { id: 'edit', label: 'Edit', icon: 'create-outline' },
        { id: 'delete', label: 'Delete', icon: 'trash-outline' },
      ],
    });
    await settle();
    const cols = [...t.element.querySelectorAll('.data-table__table > colgroup > col')] as HTMLElement[];
    expect(cols.at(-1)?.style.width).toBe(`${3 * 44 + 2 * 4 + 8}px`);
  });

  it('its header is named for assistive tech, never painted', async () => {
    const t = mountTable({ rows: [{ id: '1', name: 'Invoice' }], columns: [{ key: 'name', label: 'Name' }], actions: [{ id: 'open', label: 'Open' }] });
    await settle();
    const cell = t.element.querySelector('thead .data-table__cell--actions') as HTMLElement;
    expect(cell.getAttribute('scope')).toBe('col');
    expect(text(cell.querySelector('.data-table__sr-only'))).toBe('Actions');
  });
});

describe('the row menu keeps the action contract', () => {
  const rows = [{ id: '1', name: 'One' }, { id: '2', name: 'Two' }];
  const actions = [
    { id: 'open', label: 'Open', pinned: true },
    { id: 'edit', label: 'Edit', icon: 'create-outline' },
    { id: 'archive', label: 'Archive', icon: 'archive-outline' },
    { id: 'delete', label: 'Delete', icon: 'trash-outline', color: 'danger' },
  ];

  it('two buttons per row; the menu offers the rest with icon, label and tone, and emits the row that opened it', async () => {
    const t = mountTable({ rows, columns: [{ key: 'name', label: 'Name' }], actions, testid: 'record' });
    await settle();
    expect(buttons(actionCells(t)[1]).map((button) => button.getAttribute('data-testid'))).toEqual([
      'record-row-2-open',
      'record-row-2-edit',
      'record-row-2-menu',
    ]);
    await click(byTestId(t, 'record-row-2-menu')[0]);
    expect(menuItems(t).map(itemLabel)).toEqual(['Archive', 'Delete']);
    expect(menuItems(t).every((item) => item.querySelector('ion-icon[slot="start"]'))).toBe(true);
    expect(menuItems(t)[1].querySelector('ion-label')?.getAttribute('style')).toContain('color: var(--ion-color-danger, #c5000f)');
    await click(menuItems(t)[0]);
    expect(t.emitted('action')).toEqual([[{ actionId: 'archive', row: rows[1] }]]);
    expect(menuItems(t)).toHaveLength(0);
  });

  it('the menu of another row, opened while the last one is still going away, stays open', async () => {
    const t = mountTable({ rows, columns: [{ key: 'name', label: 'Name' }], actions, testid: 'record' });
    await settle();
    await click(byTestId(t, 'record-row-1-menu')[0]);
    await click(menuItems(t)[0]);
    expect(menuItems(t)).toHaveLength(0);
    await click(byTestId(t, 'record-row-2-menu')[0]);
    t.findComponent(PopoverStub).vm.$emit('didDismiss', { detail: { role: undefined } });
    await settle();
    expect(byTestId(t, 'record-row-2-archive')).toHaveLength(1);
  });

  it('closed by a tap outside, the next «⋮» opens its menu at once', async () => {
    const t = mountTable({ rows, columns: [{ key: 'name', label: 'Name' }], actions, testid: 'record' });
    await settle();
    await click(byTestId(t, 'record-row-1-menu')[0]);
    t.findComponent(PopoverStub).vm.$emit('willDismiss', { detail: { role: 'backdrop' } });
    await settle();
    expect(menuItems(t)).toHaveLength(0);
    await click(byTestId(t, 'record-row-1-menu')[0]);
    t.findComponent(PopoverStub).vm.$emit('didDismiss', { detail: { role: 'backdrop' } });
    await settle();
    expect(menuItems(t).map(itemLabel)).toEqual(['Archive', 'Delete']);
  });

  it('keeps the action hook in one place, on the button or on its menu item', async () => {
    const t = mountTable({ rows, columns: [{ key: 'name', label: 'Name' }], actions, testid: 'record' });
    await settle();
    expect(byTestId(t, 'record-row-1-open')[0].tagName).toBe('ION-BUTTON');
    expect(byTestId(t, 'record-row-1-delete')).toHaveLength(0);
    await click(byTestId(t, 'record-row-1-menu')[0]);
    expect(byTestId(t, 'record-row-1-delete')[0].tagName).toBe('ION-ITEM');
  });
});

describe('custom controls and the default primary action', () => {
  it('keeps the row-actions slot in the row without opening the record', async () => {
    const slots = { 'row-actions': '<template #row-actions="{ row }"><button class="own">Go {{ row.id }}</button></template>' };
    const list = mountTable({ rows: [{ id: '1', name: 'One' }], columns: [{ key: 'name', label: 'Name' }], rowClickable: true }, { slots });
    await settle();
    expect(text(list.element.querySelector('tbody .data-table__cell--actions .own'))).toBe('Go 1');
    await click(list.element.querySelector('.data-table__cell--actions .own'));
    expect(list.emitted('rowClick')).toBeUndefined();
  });

  // Slots are not reactive: a page that starts giving one later (a `v-if` on its template) is only seen if the
  // table reads its slots on every render, not once in a computed.
  it('a row-actions or cell slot the page gives after the first paint reaches the rows', async () => {
    const given = ref(false);
    const props = { rows: [{ id: '1', name: 'One' }], columns: [{ key: 'name', label: 'Name', cell: 'name' }], actions: [{ id: 'edit', label: 'Edit' }] };
    const own = {
      'row-actions': ({ row }: { row: Row }) => h('b', { class: 'own' }, `Go ${row.id}`),
      name: ({ row }: { row: Row }) => h('i', { class: 'mine' }, `Name ${row.id}`),
    };
    const list = mount({ render: () => h(DataTable as never, props, given.value ? own : {}) }, {
      global: { plugins: [createShellI18n({ locale: 'en' })], stubs: { IonPopover: PopoverStub } },
    });
    await settle();
    given.value = true;
    await settle();
    expect(text(list.element.querySelector('.data-table__cell--actions .own'))).toBe('Go 1');
    expect(text(list.element.querySelector('th .mine'))).toBe('Name 1');
  });

  it('a row keeps two buttons, icon-only, and «⋮» holds the rest', async () => {
    const props = {
      rows: [{ id: '1', name: 'Invoicing' }],
      columns: [{ key: 'name', label: 'App' }],
      actions: [
        { id: 'open', label: 'Open', icon: 'open-outline', pinned: true },
        { id: 'toggle', label: 'Turn off' },
        { id: 'delete', label: 'Delete', menuOnly: true },
      ],
      testid: 'apps',
    };
    const list = mountTable(props);
    await settle();
    const inline = [...list.element.querySelectorAll('[data-testid="apps-row"] ion-button')].map((button) => button.getAttribute('data-testid'));
    expect(inline).toEqual(['apps-row-1-open', 'apps-row-1-toggle', 'apps-row-1-menu']);
    expect(text(byTestId(list, 'apps-row-1-open')[0]), 'icon-only').toBe('');
    expect(byTestId(list, 'apps-row-1-open')[0].getAttribute('title')).toBe('Open: Invoicing');
    await click(byTestId(list, 'apps-row-1-menu')[0]);
    expect(menuItems(list).map(itemLabel)).toEqual(['Delete']);
  });
});

describe('a column with a switch', () => {
  const rows = [{ id: 'invoice', name: 'Invoicing', on: true }];
  const columns = [
    { key: 'name', label: 'App' },
    { key: 'state', label: 'State', toggle: { checked: (row: Row) => row.on === true, label: (row: Row) => `Turn ${String(row.name)} off` } },
  ];

  it('emits `toggle` with the column, the row and the state asked for, in the row and under it', async () => {
    const t = mountTable({ rows, columns: [columns[0], { ...columns[1], hidden: true }], testid: 'apps', expanded: 'invoice' });
    const inRow = mountTable({ rows, columns, testid: 'apps' });
    await settle();
    const toggles = [t.element.querySelector('.data-table__child ion-toggle'), inRow.element.querySelector('[data-testid="apps-row"] ion-toggle')] as HTMLElement[];
    for (const [index, toggle] of toggles.entries()) {
      expect(toggle.getAttribute('aria-label')).toBe('Turn Invoicing off');
      toggle.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
      await settle();
      expect([t, inRow][index].emitted('toggle')).toEqual([[{ column: 'state', row: rows[0], checked: false }]]);
    }
  });
});
