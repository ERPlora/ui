import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, reactive, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { settle } from './__tests__/harness';
import type { TableQueryState } from './routeQuery';
import { useRouteQuery } from './useRouteQuery';

const START: TableQueryState = { search: '', sort: 'name', dir: 'asc', filters: { status: 'open' }, page: 1, size: 10, columns: {}, expanded: null, open: null, modal: null };
const CONFIG = { defaults: { sort: 'name', dir: 'asc' as const, size: 10 }, pageSizes: [10, 25], filterNames: ['status', 'kind'], columnKeys: ['name', 'total'] };

async function routerAt(address: string): Promise<Router> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: { template: '<div />' } }] });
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
    expect(router.currentRoute.value.query).toEqual({ search: 'ana', status: 'open' });
  });

  it('a value the table cannot take leaves the address, and the page’s own parameters stay', async () => {
    const router = await routerAt('/list?page=abc&size=7&sort=nope&tab=paid');
    mountState(true, router);
    await settle();
    expect(router.currentRoute.value.query).toEqual({ status: 'open', tab: 'paid' });
  });

  it('a prefix keeps the table’s parameters apart', async () => {
    const router = await routerAt('/list?page=2&slots.page=3');
    const { state } = mountState('slots', router);
    await settle();
    expect(state.page).toBe(3);
    expect(router.currentRoute.value.query).toEqual({ page: '2', 'slots.page': '3', 'slots.status': 'open' });
  });

  it('what the person takes away stays away, though the table started with it', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router);
    await settle();
    state.filters = {};
    await settle();
    expect(state.filters).toEqual({});
    expect(router.currentRoute.value.query).toEqual({});
  });

  it('what the person took away stays away when the screen changes a parameter of its own', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router);
    await settle();
    state.filters = {};
    await settle();
    await router.replace({ query: { tab: 'paid' } });
    await settle();
    expect(state.filters).toEqual({});
    expect(router.currentRoute.value.query).toEqual({ tab: 'paid' });
  });

  it('Back to the address the table wrote, after a link to the same list, is put on the table', async () => {
    const router = await routerAt('/list');
    const { state } = mountState(true, router);
    await settle();
    state.search = 'ana';
    await settle();
    await router.push('/list?search=bea&status=open');
    await settle();
    expect(state.search).toBe('bea');
    router.back();
    await settle();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ search: 'ana', status: 'open' });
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
    expect(router.currentRoute.value.fullPath).toBe('/list?search=ana&status=open#paid');
  });

  it('a table that leaves the screen (another view, another tab) takes its state out of the address', async () => {
    const router = await routerAt('/list?tab=charges');
    const { state, hide } = mountState('charges', router);
    await settle();
    state.page = 2;
    await settle();
    expect(router.currentRoute.value.query).toEqual({ tab: 'charges', 'charges.status': 'open', 'charges.page': '2' });
    hide();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ tab: 'charges' });
  });
});
