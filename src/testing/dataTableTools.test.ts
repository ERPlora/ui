import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, markRaw, ref, shallowRef } from 'vue';

import DataTable from '../components/DataTable/DataTable.vue';
import type { DataTableListQuery } from '../components/DataTable/listTools';
import { useServerTable } from '../components/ServerTable/serverTable';
import { createShellI18n } from '../shell/i18n';
import { downloadList, importFile, listQueryOf, offeredListTools, provideListTools } from './dataTable';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const QUERY: DataTableListQuery = { operation: 'customer.customer.list', params: { search: 'ana' } };
/** The table a page links its DataTable to, as `useServerTable` gives it: what its list query says now. */
const linked = (query?: DataTableListQuery) => ({ listQuery: shallowRef(query) });
const Analyze: Component = markRaw({ name: 'AnalyzeButton', props: { listQuery: { type: Object, required: true } }, render: () => h('span') });

/** A page with its customers' list, as the apps' pages are: it keeps the files its table hands it. */
function page(props: Record<string, unknown>, provide: Record<symbol, unknown> = {}) {
  const imported = ref<File[]>([]);
  const Page = defineComponent({
    setup() {
      return () =>
        h(DataTable as unknown as Component, {
          rows: [{ id: '1', name: 'Ana', tier: 'gold' }],
          columns: [
            { key: 'name', label: 'Name' },
            { key: 'tier', label: 'Tier', filter: { type: 'select', options: [{ value: 'gold', label: 'Gold' }] } },
          ],
          title: 'Customers',
          testid: 'customers',
          onImport: (file: File) => imported.value.push(file),
          ...props,
        });
    },
  });
  const wrapper = mount(Page, { global: { plugins: [createShellI18n({ locale: 'en' })], provide } });
  return { wrapper, imported };
}

describe('the list tools of a DataTable, for the tests of a page', () => {
  it('reads the list query of the table the page links, or none', () => {
    expect(listQueryOf(page({ table: linked(QUERY) }).wrapper)).toEqual(QUERY);
    expect(listQueryOf(page({ table: linked() }).wrapper)).toBeUndefined();
    expect(listQueryOf(page({}).wrapper)).toBeUndefined();
  });

  it('reads it as the page changes it: the search of its server table now', async () => {
    const table = useServerTable({ operation: 'customer.customer.list', sort: 'name' });
    const { wrapper } = page({ table });
    table.search.value = 'ana';
    await wrapper.vm.$nextTick();
    expect(listQueryOf(wrapper)).toEqual({ operation: 'customer.customer.list', params: { search: 'ana', sort: 'name' } });
  });

  it('says what the toolbar offers on the list: «Download», «Import» and each piece by its name', () => {
    const tools = provideListTools({ exportList: vi.fn(), tools: [Analyze] });
    expect(offeredListTools(page({ table: linked(QUERY), importable: true }, tools).wrapper)).toEqual(['download', 'import', 'AnalyzeButton']);
    expect(offeredListTools(page({ importable: true }, tools).wrapper)).toEqual(['import']);
    expect(offeredListTools(page({}, tools).wrapper)).toEqual([]);
  });

  it('downloads the list in a format: the project’s exportList receives the request, which comes back to the test', async () => {
    const exportList = vi.fn().mockResolvedValue(undefined);
    const { wrapper } = page({ table: linked(QUERY) }, provideListTools({ exportList }));
    const request = await downloadList(wrapper, 'pdf');
    expect(exportList).toHaveBeenCalledWith(request);
    expect(request).toEqual({
      operation: 'customer.customer.list',
      params: { search: 'ana' },
      format: 'pdf',
      title: 'Customers',
      columns: [{ key: 'name', label: 'Name' }, { key: 'tier', label: 'Tier', options: { gold: 'Gold' } }],
      filterColumns: [expect.objectContaining({ key: 'tier' })],
      filters: {},
    });
  });

  it('refuses to download a list its table does not offer', async () => {
    await expect(downloadList(page({}, provideListTools({ exportList: vi.fn() })).wrapper, 'csv')).rejects.toThrow(/offers no «Download»/);
  });

  it('imports a file as the person would pick it, and the page receives it', async () => {
    const { wrapper, imported } = page({ importable: true });
    const file = new File(['name\nAna'], 'customers.xlsx');
    await importFile(wrapper, file);
    expect(imported.value).toEqual([file]);
  });

  it('refuses to import into a list that does not import', async () => {
    await expect(importFile(page({}).wrapper, new File([''], 'x.csv'))).rejects.toThrow(/offers no «Import»/);
  });

  it('picks the table by its testid on a page with more than one', () => {
    const second: Component = {
      setup: () => () =>
        h('div', [
          h(DataTable as unknown as Component, { rows: [], columns: [{ key: 'a', label: 'A' }], testid: 'first' }),
          h(DataTable as unknown as Component, { rows: [], columns: [{ key: 'a', label: 'A' }], testid: 'second', table: linked(QUERY) }),
        ]),
    };
    const wrapper = mount(second, { global: { plugins: [createShellI18n({ locale: 'en' })] } });
    expect(listQueryOf(wrapper, 'second')).toEqual(QUERY);
    expect(listQueryOf(wrapper, 'first')).toBeUndefined();
  });
});
