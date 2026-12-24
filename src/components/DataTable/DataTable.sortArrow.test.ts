import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { createShellI18n } from '../../shell/i18n';
import { ionIconSrc } from '../../shell/icons';
import { clearPage, settle, viewport } from './__tests__/harness';
import DataTable from './DataTable.vue';
import { DATA_TABLE_ICONS } from './model';
import type { DataTableSort } from './types';

const ROWS = [{ id: '1', name: 'Mug', stock: 3, price: 5 }];
const COLUMNS = ['name', 'stock', 'price'].map((key) => ({ key, label: key, sortable: true }));

/** The line of an icon's SVG: what tells one drawing from another. */
const line = (svg: string | undefined): string | undefined => /<path[^>]*\sd=["']([^"']+)["']/.exec(svg ?? '')?.[1];
const ARROWS = (['sortNone', 'sortAsc', 'sortDesc'] as const).map((name) => ({ name, line: line(ionIconSrc(DATA_TABLE_ICONS[name])) }));

/** The arrow `ion-icon` painted in each header: its `icon` property may say one and its drawing be another. */
const drawnArrows = (table: Element): Record<string, string | undefined> =>
  Object.fromEntries(
    [...table.querySelectorAll('thead th[data-column]')].map((header) => {
      const drawn = line(header.querySelector('ion-icon')?.shadowRoot?.innerHTML);
      return [header.getAttribute('data-column'), ARROWS.find((arrow) => arrow.line === drawn)?.name];
    }),
  );

/** A server-side list sorted by name until its address says otherwise, as a page with `useServerTable` keeps it. */
const Screen = defineComponent(() => {
  const order = ref<DataTableSort>({ sort: 'name', dir: 'asc' });
  return () =>
    h(DataTable, {
      serverSide: true,
      routeQuery: true,
      rows: ROWS,
      total: ROWS.length,
      columns: COLUMNS,
      sort: order.value.sort,
      sortDir: order.value.dir,
      onSortChange: (sort: DataTableSort) => (order.value = sort),
    });
});

async function openAt(address: string): Promise<Element> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: { template: '<div />' } }] });
  await router.push(address);
  const screen = mount(Screen, { attachTo: document.body, global: { plugins: [router, createShellI18n({ locale: 'en' })] } });
  await settle();
  return screen.element as Element;
}

beforeEach(() => viewport(false));
afterEach(clearPage);

it('a list opened with its order in the address draws the arrow on the sorted column only', async () => {
  const table = await openAt('/list?sort=price&dir=desc');
  await vi.waitFor(() => expect(drawnArrows(table)).toEqual({ name: 'sortNone', stock: 'sortNone', price: 'sortDesc' }));
});

it('the arrow keeps following the order picked on the headers', async () => {
  const table = await openAt('/list?sort=price');
  await vi.waitFor(() => expect(drawnArrows(table)).toEqual({ name: 'sortNone', stock: 'sortNone', price: 'sortAsc' }));
  table.querySelector<HTMLElement>('th[data-column="stock"] button')?.click();
  await vi.waitFor(() => expect(drawnArrows(table)).toEqual({ name: 'sortNone', stock: 'sortAsc', price: 'sortNone' }));
});
