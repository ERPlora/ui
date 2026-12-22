// Android's Back on the installed app with the filters panel open. The panel is part of the list, not an Ionic
// overlay the shell can close by itself: it answers the shell's `erplora:back`, so Back closes it, and the entry the
// panel added to the history (`modal=filters`) goes with it, as with the «Visible columns» window. Unanswered, Back
// fell through to the topbar's Back and the person left the list.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { askSystemBack, SHELL_BACK_EVENT } from '../../shell/system-back';
import { base } from './__tests__/filter-table';
import { byTestId, clearPage, click, mountTable, settle, viewport } from './__tests__/harness';

/** One press of the system Back, as the shell asks: `true` when the page took it. */
function pressBack(): boolean {
  const ask = new CustomEvent(SHELL_BACK_EVENT, { cancelable: true });
  window.dispatchEvent(ask);
  return ask.defaultPrevented;
}

async function routerAt(address: string): Promise<Router> {
  const blank = { template: '<div />' };
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: blank }, { path: '/list', component: blank }] });
  await router.push(address);
  await router.isReady();
  return router;
}

/** The list opened from another screen, with its filters panel open as a step of the history. */
async function listWithItsPanelInTheAddress() {
  const router = await routerAt('/');
  await router.push('/list');
  const t = mountTable({ ...base, routeQuery: true }, { router, attachTo: document.body });
  await settle();
  await click(byTestId(t, 'rules-filters-toggle')[0]);
  await settle();
  expect(router.currentRoute.value.fullPath).toBe('/list?modal=filters');
  return { router, t };
}

/** Once the history settled, the panel is closed and the list is still the screen on view. */
async function expectOnlyThePanelGone(router: Router, t: ReturnType<typeof mountTable>): Promise<void> {
  await settle();
  await settle();
  expect(router.currentRoute.value.fullPath).toBe('/list');
  expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);
}

beforeEach(() => viewport(false));
afterEach(clearPage);

describe('DataTable filters panel and the system Back', () => {
  it('Back with the panel open closes it, the page keeps the press and the focus goes back to the funnel', async () => {
    const t = mountTable(base, { attachTo: document.body });
    const funnel = byTestId(t, 'rules-filters-toggle')[0];
    await click(funnel);
    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(1);

    expect(pressBack()).toBe(true);
    await settle();

    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);
    expect(document.activeElement === funnel, 'the focus is back on the funnel').toBe(true);
  });

  it('with the panel closed, Back is left to the shell', async () => {
    const t = mountTable(base, { attachTo: document.body });
    await click(byTestId(t, 'rules-filters-toggle')[0]);
    await click(byTestId(t, 'rules-filters-close')[0]);
    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);

    expect(pressBack()).toBe(false);
  });

  it('on the list, Back takes away only the panel’s own entry of the history', async () => {
    const { router, t } = await listWithItsPanelInTheAddress();
    const back = vi.spyOn(router, 'back');

    expect(pressBack()).toBe(true);
    await expectOnlyThePanelGone(router, t);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('the browser’s Back closes a panel that is not in the address', async () => {
    const t = mountTable(base, { attachTo: document.body });
    await click(byTestId(t, 'rules-filters-toggle')[0]);

    expect(askSystemBack({ from: 'browser' })).toBe(true);
    await settle();

    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);
  });

  it('the browser’s Back on a panel in the address is left to its own step, which closes it', async () => {
    const { router, t } = await listWithItsPanelInTheAddress();

    expect(askSystemBack({ from: 'browser' })).toBe(false);
    router.back();
    await expectOnlyThePanelGone(router, t);
  });
});
