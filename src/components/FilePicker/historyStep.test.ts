import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { HISTORY_STEP, useHistoryStep } from './historyStep';

async function mountStep(withRouter = true) {
  const open = ref(false);
  const close = vi.fn(() => {
    open.value = false;
  });
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] });
  // A screen behind, so that a Back too many would show.
  await router.push('/home');
  await router.push('/products?page=2');
  const Host = defineComponent({
    setup() {
      useHistoryStep(() => open.value, close);
      return () => h('div');
    },
  });
  mount(Host, { global: { plugins: withRouter ? [router] : [] } });
  return { open, close, router };
}

const settle = async () => {
  await nextTick();
  await flushPromises();
};

/** Back on a memory history: vue-router hears it as it hears the browser's. */
async function back(router: Router) {
  router.back();
  await settle();
}

describe('useHistoryStep', () => {
  it('adds a step to the history when it opens, keeping the address it had', async () => {
    const { open, router } = await mountStep();
    open.value = true;
    await settle();
    expect(router.currentRoute.value.fullPath).toBe(`/products?page=2&${HISTORY_STEP}=1`);
  });

  it('closes on Back, which takes its step away', async () => {
    const { open, close, router } = await mountStep();
    open.value = true;
    await settle();
    await back(router);
    expect(close).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.fullPath).toBe('/products?page=2');
  });

  it('takes its step back when it is closed another way', async () => {
    const { open, close, router } = await mountStep();
    open.value = true;
    await settle();
    open.value = false;
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/products?page=2');
    expect(close).not.toHaveBeenCalled();
  });

  it('never goes back past its own step when the router refused it', async () => {
    const { open, router } = await mountStep();
    router.beforeEach((to) => !to.query[HISTORY_STEP]);
    open.value = true;
    await settle();
    open.value = false;
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/products?page=2');
  });

  it('adds nothing where there is no router', async () => {
    const { open, close } = await mountStep(false);
    open.value = true;
    await settle();
    open.value = false;
    await settle();
    expect(close).not.toHaveBeenCalled();
  });
});
