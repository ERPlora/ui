import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, type MaybeRefOrGetter, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { useViewQuery, type ViewQueryOptions } from './useViewQuery';

const blank = { render: () => null };
const VIEWS = ['occupancy', 'slots', 'blocked'] as const;

async function routerAt(address: string): Promise<Router> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/availability', component: blank }, { path: '/other', component: blank }],
  });
  await router.push(address);
  await router.isReady();
  return router;
}

function views(router: Router | null, list: MaybeRefOrGetter<readonly string[]> = VIEWS, options?: ViewQueryOptions) {
  let made!: ReturnType<typeof useViewQuery<string>>;
  const page = defineComponent({
    setup() {
      made = useViewQuery(list, options);
      return () => null;
    },
  });
  mount(page, { global: { plugins: router ? [router] : [] } });
  return made;
}

const query = (router: Router) => ({ ...router.currentRoute.value.query });

describe('useViewQuery', () => {
  it('shows the view the address names', async () => {
    const { view } = views(await routerAt('/availability?view=slots'));

    expect(view.value).toBe('slots');
  });

  it('shows the first view when the address names none or one that does not exist', async () => {
    expect(views(await routerAt('/availability')).view.value).toBe('occupancy');
    expect(views(await routerAt('/availability?view=nope')).view.value).toBe('occupancy');
  });

  it('replaces the entry instead of adding one, so Back leaves the screen', async () => {
    const router = await routerAt('/availability');
    const push = vi.spyOn(router, 'push');
    const replace = vi.spyOn(router, 'replace');
    const { view, show } = views(router);

    await show('slots');

    expect(push).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledOnce();
    expect(query(router)).toEqual({ view: 'slots' });
    expect(view.value).toBe('slots');
  });

  it('leaves the first view out of the address', async () => {
    const router = await routerAt('/availability?view=slots');
    const { view, show } = views(router);

    await show('occupancy');

    expect(query(router)).toEqual({});
    expect(view.value).toBe('occupancy');
  });

  it('drops what the view it leaves wrote in the address and keeps the parameters named in keep', async () => {
    const router = await routerAt('/availability?view=slots&slots.page=2&slots.search=noon&day=2026-12-13');
    const { show } = views(router, VIEWS, { keep: ['day'] });

    await show('blocked');
    expect(query(router)).toEqual({ view: 'blocked', day: '2026-12-13' });

    await router.replace({ query: { view: 'blocked', search: 'x', day: '2026-12-14' } });
    await show('occupancy');
    expect(query(router)).toEqual({ day: '2026-12-14' });
  });

  it('drops the unprefixed parameters of the first view when it leaves it', async () => {
    const router = await routerAt('/availability?search=noon&page=3&sort=time');
    const { show } = views(router);

    await show('slots');

    expect(query(router)).toEqual({ view: 'slots' });
  });

  it('goes the same way when the view is set', async () => {
    const router = await routerAt('/availability?search=noon');
    const replace = vi.spyOn(router, 'replace');
    const { view } = views(router);

    view.value = 'blocked';
    await flushPromises();

    expect(replace).toHaveBeenCalledOnce();
    expect(query(router)).toEqual({ view: 'blocked' });
    expect(view.value).toBe('blocked');
  });

  it('leaves the address alone when asked for the view already shown or for one it does not have', async () => {
    const router = await routerAt('/availability?view=slots&slots.page=2');
    const replace = vi.spyOn(router, 'replace');
    const { show } = views(router);

    await show('slots');
    await show('nope');

    expect(replace).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ view: 'slots', 'slots.page': '2' });
  });

  it('reads and writes the parameter it is given', async () => {
    const router = await routerAt('/availability?part=orders&view=ignored');
    const { view, show } = views(router, ['data', 'purchases', 'orders'], { param: 'part' });

    expect(view.value).toBe('orders');
    await show('purchases');
    expect(query(router)).toEqual({ part: 'purchases' });
    await show('data');
    expect(query(router)).toEqual({});
  });

  it('stands still while another screen is on view, as the one Ionic keeps mounted underneath', async () => {
    const router = await routerAt('/availability?view=slots');
    const { view, show } = views(router);

    await router.push('/other?view=blocked');
    expect(view.value).toBe('slots');

    const replace = vi.spyOn(router, 'replace');
    await show('blocked');
    expect(replace).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/other?view=blocked');

    await router.push('/availability?view=blocked');
    expect(view.value).toBe('blocked');
  });

  it('follows views that change', async () => {
    const router = await routerAt('/availability?view=orders');
    const list = ref<string[]>(['data', 'purchases']);
    const { view } = views(router, list);

    expect(view.value).toBe('data');
    list.value = ['data', 'purchases', 'orders'];
    expect(view.value).toBe('orders');
    list.value = ['data', 'purchases'];
    expect(view.value).toBe('data');
  });

  it('keeps the screen own # when it changes the view', async () => {
    const router = await routerAt('/availability#top');

    await views(router).show('slots');

    expect(router.currentRoute.value.hash).toBe('#top');
  });

  it('shows the first view and moves nothing without a router', () => {
    const { view, show } = views(null);

    expect(view.value).toBe('occupancy');
    return expect(show('slots')).resolves.toBeUndefined();
  });
});
