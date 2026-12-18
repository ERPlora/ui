import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, reactive, ref } from 'vue';
import { createMemoryHistory, createRouter, type RouteComponent, type Router, type RouteRecordRaw } from 'vue-router';

import { settle } from './__tests__/harness';
import type { TableQueryState } from './routeQuery';
import { useRouteQuery } from './useRouteQuery';

const START: TableQueryState = { search: '', sort: 'name', dir: 'asc', filters: { status: 'open' }, page: 1, size: 10, columns: {}, expanded: null, open: null, modal: null };
const CONFIG = { defaults: { sort: 'name', dir: 'asc' as const, size: 10 }, pageSizes: [10, 25], filterNames: ['status', 'kind'], columnKeys: ['name', 'total'], sortKeys: ['name', 'total'] };

async function routerAt(address: string, more: RouteRecordRaw[] = []): Promise<Router> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: { template: '<div />' } }, ...more] });
  await router.push(address);
  await router.isReady();
  return router;
}

/** A table reduced to its state: what the address applies is what it shows. */
function mountState(key: boolean | string | undefined, router?: Router, initial: Partial<TableQueryState> = {}) {
  const state = reactive<TableQueryState>({ ...START, filters: { ...START.filters }, ...initial });
  const apply = vi.fn((changes: Partial<TableQueryState>) => Object.assign(state, changes));
  const Table = defineComponent({
    setup() {
      useRouteQuery({ key, config: () => CONFIG, state: () => ({ ...state, filters: { ...state.filters } }), apply });
      return () => h('div');
    },
  });
  // The table on a screen that can take it away (another view, another tab): unmounting the whole app would reset the
  // router.
  const shown = ref(true);
  const Screen = { setup: () => () => (shown.value ? h(Table) : h('p')) };
  mount(Screen, { global: { plugins: router ? [router] : [] } });
  return { state, apply, hide: () => (shown.value = false) };
}

/** A record's page loaded when it is first opened, as the Hub's are: the way there waits until it loads or fails. */
function heldPage() {
  let load = (): void => undefined;
  let fail = (): void => undefined;
  const loading = new Promise<RouteComponent>((resolve, reject) => {
    load = () => resolve({ template: '<div />' });
    fail = () => reject(new Error('offline'));
  });
  return { loading, load: () => load(), fail: () => fail() };
}

/** The list with a row opening (`record` is its route, still on its way) when the search «ana» lands. */
async function searchWhileOpening(record: RouteRecordRaw) {
  const router = await routerAt('/list', [record]);
  const { state } = mountState(true, router);
  await settle();
  const opening = router.push('/list/7').catch(() => undefined);
  await settle();
  state.search = 'ana';
  await settle();
  return { router, state, opening };
}

describe('useRouteQuery', () => {
  it('without a router, or turned off, it neither reads nor writes', async () => {
    const off = mountState(true);
    const router = await routerAt('/list?page=3');
    const unset = mountState(undefined, router);
    await settle();
    expect(off.apply).not.toHaveBeenCalled();
    expect(unset.apply).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/list?page=3');
  });

  it('a parameter the address leaves out keeps what the table started with', async () => {
    const router = await routerAt('/list?search=ana');
    const { state } = mountState(true, router);
    await settle();
    expect(state.search).toBe('ana');
    expect(state.filters).toEqual({ status: 'open' });
    expect(router.currentRoute.value.query).toEqual({ search: 'ana' });
  });

  it('a value the table cannot take leaves the address, and the page’s own parameters stay', async () => {
    const router = await routerAt('/list?page=abc&size=7&sort=nope&tab=paid');
    mountState(true, router);
    await settle();
    expect(router.currentRoute.value.query).toEqual({ tab: 'paid' });
  });

  it('a prefix keeps the table’s parameters apart', async () => {
    const router = await routerAt('/list?page=2&slots.page=3');
    const { state } = mountState('slots', router);
    await settle();
    expect(state.page).toBe(3);
    expect(router.currentRoute.value.query).toEqual({ page: '2', 'slots.page': '3' });
  });

  it('a starting filter the person takes away is written empty, so it stays away on a reload', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router);
    await settle();
    state.filters = {};
    await settle();
    expect(state.filters).toEqual({});
    expect(router.currentRoute.value.query).toEqual({ status: '' });
    const reloaded = mountState(true, await routerAt(router.currentRoute.value.fullPath));
    await settle();
    expect(reloaded.state.filters).toEqual({});
  });

  it('a starting filter taken away stays away beside another filter, and leaves the address once it is back', async () => {
    const router = await routerAt('/list?kind=b&status=');
    const { state } = mountState(true, router);
    await settle();
    expect(state.filters).toEqual({ kind: 'b' });
    state.filters = { kind: 'b', status: 'open' };
    await settle();
    expect(router.currentRoute.value.query).toEqual({ kind: 'b' });
  });

  it('a link that names another filter keeps the starting one', async () => {
    const { state } = mountState(true, await routerAt('/list?kind=b'));
    await settle();
    expect(state.filters).toEqual({ status: 'open', kind: 'b' });
  });

  it('what a screen reads from the address is not what the table starts with: without it, the list is whole', async () => {
    const router = await routerAt('/list?search=ana&status=paid');
    const { state } = mountState(true, router, { search: 'ana', filters: { status: 'paid' } });
    await settle();
    expect(router.currentRoute.value.query).toEqual({ search: 'ana', status: 'paid' });
    await router.push('/list');
    await settle();
    expect(state).toMatchObject({ search: '', filters: {} });
    expect(router.currentRoute.value.query).toEqual({});
  });

  it('a starting filter no column declares yet stays on the table', async () => {
    const { state } = mountState(true, await routerAt('/list?kind=b'), { filters: { statement: 's1' } });
    await settle();
    expect(state.filters).toEqual({ statement: 's1', kind: 'b' });
  });

  it('what the person took away stays away when the screen changes a parameter of its own', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router);
    await settle();
    state.filters = {};
    await settle();
    await router.replace({ query: { ...router.currentRoute.value.query, tab: 'paid' } });
    await settle();
    expect(state.filters).toEqual({});
    expect(router.currentRoute.value.query).toEqual({ status: '', tab: 'paid' });
  });

  it('a search the table started with and the person cleared stays cleared while the address moves on', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router, { search: 'ana' });
    await settle();
    expect(router.currentRoute.value.query).toEqual({ search: 'ana' });
    state.search = '';
    await settle();
    expect(state.search).toBe('');
    state.page = 2;
    await settle();
    await router.replace({ query: { ...router.currentRoute.value.query, tab: 'paid' } });
    await settle();
    expect(state).toMatchObject({ search: '', page: 2 });
    expect(router.currentRoute.value.query).toEqual({ page: '2', tab: 'paid' });
  });

  it('Back to the address the table wrote, after a link to the same list, is put on the table', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router);
    await settle();
    state.search = 'ana';
    await settle();
    await router.push('/list?search=bea');
    await settle();
    expect(state.search).toBe('bea');
    router.back();
    await settle();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ search: 'ana' });
    expect(state.search).toBe('ana');
  });

  it('the page the table started on stays when the address says none', async () => {
    const router = await routerAt('/list');
    const { state, apply } = mountState(true, router, { page: 3 });
    await settle();
    expect(apply).not.toHaveBeenCalledWith({ page: 1 });
    expect(state.page).toBe(3);
  });

  it('writing the address keeps the screen’s own `#` (a tab)', async () => {
    const router = await routerAt('/list#paid');
    const { state } = mountState(true, router);
    await settle();
    state.search = 'ana';
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/list?search=ana#paid');
  });

  it('a search that lands while a row is opening does not stop the record from opening', async () => {
    const page = heldPage();
    const { router, opening } = await searchWhileOpening({ path: '/list/:id', component: () => page.loading });
    page.load();
    await opening;
    expect(router.currentRoute.value.fullPath).toBe('/list/7');
  });

  it('a search that lands while a row is opening reaches the address when the record does not open', async () => {
    let refuse = (): void => undefined;
    const held = () => new Promise<boolean>((resolve) => (refuse = () => resolve(false)));
    const { router, opening } = await searchWhileOpening({ path: '/list/:id', component: { template: '<div />' }, beforeEnter: held });
    refuse();
    await opening;
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/list?search=ana');
  });

  it('a search that landed while a row was opening is in the address once the person is back on the list', async () => {
    const page = heldPage();
    const { router, state, opening } = await searchWhileOpening({ path: '/list/:id', component: () => page.loading });
    page.load();
    await opening;
    await settle();
    router.back();
    await settle();
    expect(state.search).toBe('ana');
    expect(router.currentRoute.value.fullPath).toBe('/list?search=ana');
  });

  it('a record whose page fails to load does not stop the table from writing in the address', async () => {
    const page = heldPage();
    const { router, state, opening } = await searchWhileOpening({ path: '/list/:id', component: () => page.loading });
    router.onError(() => undefined);
    page.fail();
    await opening;
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/list?search=ana');
    state.search = 'anab';
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/list?search=anab');
  });

  it('a table that leaves the screen (another view, another tab) takes its state out of the address', async () => {
    const router = await routerAt('/list?tab=charges');
    const { state, hide } = mountState('charges', router);
    await settle();
    state.page = 2;
    await settle();
    expect(router.currentRoute.value.query).toEqual({ tab: 'charges', 'charges.page': '2' });
    hide();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ tab: 'charges' });
  });
});
