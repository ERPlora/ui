// A record opened in a window over the list (`v-model:record`) has its own address: `open=<id>&modal=record` on top of
// the list's. Opening it is a step of the history that Back undoes; closing it with its own button goes back, or, when
// it was opened from a link with no list behind it, puts the list's address in its place.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter, createWebHistory, type Router } from 'vue-router';

import { createShellI18n } from '../../shell/i18n';
import { PopoverStub } from '../../testing/ionic';
import { IonModalStub } from '../FormModal/__tests__/ionModalStub';
import { COLUMNS } from './__tests__/filter-table';
import { clearPage, settle, viewport } from './__tests__/harness';
import DataTable from './DataTable.vue';

const blank = { template: '<div />' };
const ROWS = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1), name: `Row ${i + 1}`, status: 'active', rate: i, day: '2026-10-14', note: '' }));

async function routerAt(address: string): Promise<Router> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: blank }] });
  await router.push(address);
  await router.isReady();
  return router;
}

/** A screen with its list and the record it shows in a window, as a page binds them. */
function screen(router: Router, routeQuery: boolean | string = true) {
  const record = ref<string | null>(null);
  const Screen = defineComponent({
    setup: () => () =>
      h(DataTable as never, {
        rows: ROWS,
        columns: COLUMNS,
        testid: 'rules',
        searchKeys: ['name'],
        pageSize: 10,
        routeQuery,
        record: record.value,
        'onUpdate:record': (id: string | null) => (record.value = id),
      }),
  });
  mount(Screen, { global: { plugins: [router, createShellI18n({ locale: 'en' })], stubs: { IonPopover: PopoverStub, IonModal: IonModalStub } } });
  return record;
}

const query = (router: Router) => ({ ...router.currentRoute.value.query });

beforeEach(() => viewport(false));
afterEach(clearPage);

describe('`v-model:record`: the record open in a window over the list has its own address', () => {
  it('a link to the record opens it over the list as it was left', async () => {
    const record = screen(await routerAt('/list?search=row&page=2&open=17&modal=record'));
    await settle();
    expect(record.value).toBe('17');
  });

  it('opening it adds an entry to the history, over the list’s own state', async () => {
    const router = await routerAt('/list?search=row');
    const push = vi.spyOn(router, 'push');
    const record = screen(router);
    await settle();
    record.value = '4';
    await settle();
    expect(push).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ search: 'row', open: '4', modal: 'record' });
  });

  it('Back closes it and leaves the list as it was', async () => {
    const router = await routerAt('/list?search=row');
    const record = screen(router);
    await settle();
    record.value = '4';
    await settle();
    router.back();
    await settle();
    expect(record.value).toBeNull();
    expect(query(router)).toEqual({ search: 'row' });
  });

  it('closed with its own button, it goes back in the history instead of adding an entry', async () => {
    const router = await routerAt('/list?search=row');
    const back = vi.spyOn(router, 'back');
    const record = screen(router);
    await settle();
    record.value = '4';
    await settle();
    record.value = null;
    await settle();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ search: 'row' });
  });

  it('opened from a link with no list behind it, closing puts the list’s address in its place', async () => {
    const router = await routerAt('/list?search=row&open=17&modal=record');
    const back = vi.spyOn(router, 'back');
    const replace = vi.spyOn(router, 'replace');
    const record = screen(router);
    await settle();
    expect([record.value, query(router)]).toEqual(['17', { search: 'row', open: '17', modal: 'record' }]);
    record.value = null;
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ search: 'row' });
  });

  it('reloaded with the record open over its list, closing it goes back to the list instead of repeating it', async () => {
    window.history.replaceState(null, '', '/');
    const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:any(.*)*', component: blank }] });
    await router.push('/list?search=row');
    await router.push('/list?search=row&open=17&modal=record');
    await router.isReady();
    const back = vi.spyOn(router, 'back').mockImplementation(() => undefined);
    const replace = vi.spyOn(router, 'replace');
    const record = screen(router);
    await settle();
    expect(record.value).toBe('17');
    record.value = null;
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it('opened from a link on another screen, closing puts the list in its place and leaves that screen behind', async () => {
    window.history.replaceState(null, '', '/');
    const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:any(.*)*', component: blank }] });
    await router.push('/home');
    await router.push('/list?open=17&modal=record');
    await router.isReady();
    const back = vi.spyOn(router, 'back').mockImplementation(() => undefined);
    const record = screen(router);
    await settle();
    record.value = null;
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(query(router)).toEqual({});
  });

  it('with the list searched otherwise behind it, closing puts this list in its place', async () => {
    window.history.replaceState(null, '', '/');
    const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:any(.*)*', component: blank }] });
    await router.push('/list?search=other');
    await router.push('/list?search=row&open=17&modal=record');
    await router.isReady();
    const back = vi.spyOn(router, 'back').mockImplementation(() => undefined);
    const record = screen(router);
    await settle();
    record.value = null;
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ search: 'row' });
  });

  it('another record opened over the open one replaces its entry', async () => {
    const router = await routerAt('/list');
    const push = vi.spyOn(router, 'push');
    const record = screen(router);
    await settle();
    record.value = '4';
    await settle();
    record.value = '5';
    await settle();
    expect(push).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ open: '5', modal: 'record' });
  });

  it('a link to another record while one is open shows that one', async () => {
    const router = await routerAt('/list?open=4&modal=record');
    const record = screen(router);
    await settle();
    await router.push('/list?open=5&modal=record');
    await settle();
    expect(record.value).toBe('5');
  });

  it('an `open` without `modal=record` opens nothing, and leaves the address without adding an entry', async () => {
    const router = await routerAt('/list?search=row&open=4');
    const push = vi.spyOn(router, 'push');
    const record = screen(router);
    await settle();
    expect(record.value).toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ search: 'row' });
  });

  it('a second table of the screen keeps its record under its own prefix', async () => {
    const router = await routerAt('/list?slots.open=9&slots.modal=record');
    const record = screen(router, 'slots');
    await settle();
    expect(record.value).toBe('9');
  });

  it('without `route-query` the record stays out of the address', async () => {
    const router = await routerAt('/list');
    const push = vi.spyOn(router, 'push');
    const record = screen(router, false);
    await settle();
    record.value = '4';
    await settle();
    expect(push).not.toHaveBeenCalled();
    expect(query(router)).toEqual({});
  });
});
