import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, onMounted, ref, watch } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { createShellI18n } from '../../shell/i18n';
import { PopoverStub } from '../../testing/ionic';
import { IonModalStub } from '../FormModal/__tests__/ionModalStub';
import { COLUMNS, ROWS } from './__tests__/filter-table';
import { byTestId, clearPage, click, dataRows, mountTable, settle, type, viewport } from './__tests__/harness';
import DataTable from './DataTable.vue';

const blank = { template: '<div />' };

async function routerAt(address: string): Promise<Router> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: blank }, { path: '/other', component: blank }] });
  await router.push(address);
  await router.isReady();
  return router;
}

const MANY = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1), name: `Row ${i + 1}`, status: i % 2 ? 'inactive' : 'active', rate: i, day: '2026-10-14', note: '' }));
const table = { rows: MANY, columns: COLUMNS, testid: 'rules', searchKeys: ['name'], pageSize: 10, pageSizeOptions: [10, 25] };
const query = (router: Router) => ({ ...router.currentRoute.value.query });
const shownIds = (t: ReturnType<typeof mountTable>) => dataRows(t).map((row) => row.getAttribute('data-id'));

beforeEach(() => viewport(false));
afterEach(clearPage);

describe('`route-query`: the table keeps what the person sees in the address', () => {
  it('a reload of the address shows the list as it was left: search, filters, sort, page and size', async () => {
    const router = await routerAt('/list?search=row&status=inactive&sort=rate&dir=desc&page=2&size=10');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    expect((t.element.querySelector('ion-searchbar') as HTMLElement & { value?: string }).value).toBe('row');
    expect(byTestId(t, 'rules-filters-count')[0]?.textContent?.trim()).toBe('1');
    // Inactive rows are the odd rates; sorted down from 29, the second page of ten starts at rate 9.
    expect(shownIds(t)).toEqual(['10', '8', '6', '4', '2']);
  });

  it('what the person changes is written to the address and replaces the entry', async () => {
    const router = await routerAt('/list?tab=open');
    const push = vi.spyOn(router, 'push');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    await type(t, 'row 1');
    await click(byTestId(t, 'rules-page-next')[0]);
    expect(query(router)).toEqual({ tab: 'open', search: 'row 1', page: '2' });
    expect(push).not.toHaveBeenCalled();
  });

  it('what equals its default is left out of the address', async () => {
    const router = await routerAt('/list?page=2');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    await click(byTestId(t, 'rules-page-prev')[0]);
    expect(query(router)).toEqual({});
  });

  it('the row opened under itself travels in the address and comes back', async () => {
    const router = await routerAt('/list?columns=-status&expanded=3');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    expect(t.emitted('update:expanded')).toEqual([['3']]);
    await click(byTestId(t, 'rules-row-3-expand')[0]);
    expect(query(router)).toEqual({ columns: '-status' });
  });

  it('the columns the person placed travel in the address', async () => {
    const router = await routerAt('/list?columns=-status');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    expect(t.emitted('update:columnChoice')).toEqual([[{ status: 'row' }]]);
  });

  it('a second table of the screen writes under its own prefix and leaves the first one’s alone', async () => {
    const router = await routerAt('/list?page=2&slots.page=3');
    const first = mountTable({ ...table, routeQuery: true }, { router });
    const second = mountTable({ ...table, routeQuery: 'slots' }, { router });
    await settle();
    expect(first.emitted('pageChange')).toEqual([[1]]);
    expect(second.emitted('pageChange')).toEqual([[2]]);
    await click(byTestId(second, 'rules-page-prev')[0]);
    expect(query(router)).toEqual({ page: '2', 'slots.page': '2' });
  });

  it('without `route-query` the address is left alone', async () => {
    const router = await routerAt('/list?search=row&page=2');
    const replace = vi.spyOn(router, 'replace');
    const t = mountTable(table, { router });
    await settle();
    await click(byTestId(t, 'rules-page-next')[0]);
    expect(t.emitted('update:search')).toBeUndefined();
    expect(replace).not.toHaveBeenCalled();
  });

  it('a screen kept alive under another one (Ionic’s stack) neither reads nor writes the other’s address', async () => {
    const router = await routerAt('/list?page=2');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    await router.push('/other?page=3&search=x');
    await settle();
    expect(t.emitted('pageChange')).toEqual([[1]]);
    expect(t.emitted('update:search')).toBeUndefined();
    expect(query(router)).toEqual({ page: '3', search: 'x' });
  });

  it('an address changed by the browser (Back, a link to the same list) is put on the table', async () => {
    const router = await routerAt('/list');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    await router.push('/list?status=active&page=2');
    await settle();
    expect(t.emitted('update:filters')).toEqual([[{ status: 'active' }]]);
    expect(t.emitted('pageChange')?.at(-1)).toEqual([1]);
  });
});

describe('`route-query`: the list’s dialogs are a step of the history', () => {
  it('opening the filters adds an entry that Back closes and Forward opens again', async () => {
    const router = await routerAt('/list');
    const t = mountTable({ ...table, routeQuery: true }, { router, attachTo: document.body });
    await settle();
    await click(byTestId(t, 'rules-filters-toggle')[0]);
    expect(query(router)).toEqual({ modal: 'filters' });
    router.back();
    await settle();
    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);
    expect(query(router)).toEqual({});
    router.forward();
    await settle();
    await settle();
    expect(query(router)).toEqual({ modal: 'filters' });
    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(1);
  });

  it('closed with its own button, the filters go back in the history and keep what was applied', async () => {
    const router = await routerAt('/list');
    const back = vi.spyOn(router, 'back');
    const t = mountTable({ ...table, routeQuery: true }, { router, attachTo: document.body });
    await settle();
    await click(byTestId(t, 'rules-filters-toggle')[0]);
    t.findComponent({ name: 'DataTableFilterPanel' }).vm.$emit('apply', { status: 'active' });
    await settle();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ status: 'active' });
    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);
  });

  it('opened from a link, the dialog closes onto the list without leaving it', async () => {
    const router = await routerAt('/list?modal=columns&search=row');
    const back = vi.spyOn(router, 'back');
    const t = mountTable({ ...table, routeQuery: true }, { router });
    await settle();
    expect(byTestId(t, 'rules-columns-close')).toHaveLength(1);
    await click(byTestId(t, 'rules-columns-close')[0]);
    expect(back).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ search: 'row' });
  });
});

describe('`route-query` in server mode: the page hears the address as it would the person', () => {
  const Page = defineComponent({
    setup() {
      // As the lists of the apps do: a new search or new filters start again from the first page, in a watcher.
      const search = ref('');
      const filters = ref<Record<string, string>>({});
      const page = ref(0);
      const pageAtMount = ref(-1);
      watch([search, filters], () => (page.value = 0));
      onMounted(() => (pageAtMount.value = page.value));
      return () =>
        h(DataTable as never, {
          rows: ROWS,
          columns: COLUMNS,
          testid: 'rules',
          serverSide: true,
          total: 300,
          pageSize: 10,
          routeQuery: true,
          search: search.value,
          filters: filters.value,
          page: page.value,
          'onUpdate:search': (value: string) => (search.value = value),
          onFiltersChange: (value: Record<string, string>) => (filters.value = value),
          onPageChange: (value: number) => (page.value = value),
          'data-page-at-mount': pageAtMount.value,
        });
    },
  });

  it('the page’s first query already asks for the page of the address, after its search and filters', async () => {
    const router = await routerAt('/list?search=ana&status=active&page=4');
    const page = mount(Page, {
      global: { plugins: [router, createShellI18n({ locale: 'en' })], stubs: { IonPopover: PopoverStub, IonModal: IonModalStub } },
    });
    await settle();
    expect(page.element.getAttribute('data-page-at-mount')).toBe('3');
    expect(query(router)).toEqual({ search: 'ana', status: 'active', page: '4' });
  });

  it('asks for the sort of the address only by a column it sorts by: another one is the list’s own order', async () => {
    const asked: unknown[] = [];
    const open = async (address: string) => {
      const router = await routerAt(address);
      const columns = COLUMNS.map((column) => ({ ...column, sortable: column.key === 'name' }));
      const props = { rows: ROWS, columns, testid: 'rules', serverSide: true, total: 3, routeQuery: true };
      mount({ render: () => h(DataTable as never, { ...props, onSortChange: (sort: unknown) => asked.push(sort) }) }, {
        global: { plugins: [router, createShellI18n({ locale: 'en' })], stubs: { IonPopover: PopoverStub, IonModal: IonModalStub } },
      });
      await settle();
    };
    await open('/list?sort=note&dir=desc');
    await open('/list?sort=name&dir=desc');
    expect(asked).toEqual([
      { sort: '', dir: 'desc' },
      { sort: 'name', dir: 'desc' },
    ]);
  });

  it('a list that starts filtered and had that filter cleared asks for every row on a reload', async () => {
    const asked: Record<string, string>[] = [];
    const List = {
      setup() {
        const filters = ref<Record<string, string>>({ status: 'active' });
        onMounted(() => asked.push(filters.value));
        return () =>
          h(DataTable as never, {
            rows: ROWS,
            columns: COLUMNS,
            testid: 'rules',
            serverSide: true,
            total: 3,
            routeQuery: true,
            filters: filters.value,
            onFiltersChange: (value: Record<string, string>) => (filters.value = value),
          });
      },
    };
    const open = async (address: string) => {
      const router = await routerAt(address);
      const list = mount(List, {
        attachTo: document.body,
        global: { plugins: [router, createShellI18n({ locale: 'en' })], stubs: { IonPopover: PopoverStub, IonModal: IonModalStub } },
      });
      await settle();
      return { router, list };
    };
    const { router, list } = await open('/list');
    expect(query(router)).toEqual({});
    await click(list.element.querySelector('[data-testid="rules-filters-toggle"]'));
    await click(list.element.querySelector('[data-testid="rules-filters-clear"]'));
    await settle();
    expect(query(router)).toMatchObject({ status: '' });
    await open('/list?status=');
    expect(asked).toEqual([{ status: 'active' }, {}]);
  });
});
