import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const clearance = vi.hoisted(() => ({
  placeClearOfControls: vi.fn<(room: NoticeRoom, middle: number, own: readonly Element[]) => Placement>(),
}));
vi.mock('../toast-clearance', () => ({ placeClearOfControls: clearance.placeClearOfControls }));
vi.mock('./flight', () => ({ flyToBell: vi.fn() }));

import { componentCss, declaration } from '../../components/__tests__/themeContrast';
import { createShellI18n } from '../i18n';
import type { NoticeRoom, Placement } from '../toast-clearance';
import ActionArrival from './ActionArrival.vue';
import { connectActionCenter, useActionCenter } from './center';
import type { ActionNotice } from './types';

/** Where the card stands under the bar of a tablet held sideways: 380 px wide at the right, its top at y=72. */
const LAYER = DOMRect.fromRect({ x: 880, y: 72, width: 380, height: 0 });
/** How high the card of a new order is there. */
const HEIGHT = 153;

const order = (id: string): ActionNotice => ({
  id,
  severity: 'warning',
  icon: 'ion:receipt-outline',
  label: '1 order to accept',
  title: '1 order to accept',
  body: 'An order for pickup or delivery is waiting: accept it or reject it.',
  action: { label: 'See the orders', to: '/online_order/orders' },
});

let wrapper: VueWrapper | undefined;
let disconnect: (() => void) | undefined;
const notices = ref<readonly ActionNotice[] | undefined>([]);

/** A new notice, and the frame after it, once the screen it came with is on view. */
async function arrives(item: ActionNotice): Promise<void> {
  notices.value = [item];
  await flushPromises();
  await new Promise((frame) => requestAnimationFrame(frame));
  await flushPromises();
}

const layer = () => wrapper!.get('.action-arrival-layer').element as HTMLElement;
const card = () => wrapper!.get('[data-testid="action-arrival"]');
const lastCall = () => clearance.placeClearOfControls.mock.calls.at(-1);

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  const unstubbed = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('action-arrival-layer') ? LAYER : unstubbed.call(this);
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('action-arrival') ? HEIGHT : 0;
  });
  clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start, seeThrough: false }));
  notices.value = [];
  disconnect = connectActionCenter({ notices, failed: ref(false) });
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] });
  wrapper = mount(ActionArrival, { global: { plugins: [router, createShellI18n({ locale: 'en' })] }, attachTo: document.body });
});

afterEach(() => {
  wrapper?.unmount();
  disconnect?.();
  wrapper = undefined;
  disconnect = undefined;
  clearance.placeClearOfControls.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

// Online orders › Orders on a tablet held sideways: the card of a new order lay on the first row's «Accept» and
// «Reject», and a tap meant for «Accept» landed on the card. It follows the rule of the toasts.
describe('ActionArrival: clear of the controls of the screen', () => {
  it('as it comes, moves from under the bar to where the screen has room for it, reading the screen without itself', async () => {
    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start + 130, seeThrough: false }));
    await arrives(order('online_order.to_accept'));
    expect(lastCall()).toEqual([
      { edge: 'top', left: 880, right: 1260, height: HEIGHT, start: 72 },
      window.innerHeight / 2,
      [layer()],
    ]);
    expect(layer().style.paddingTop).toBe('130px');
    expect(card().classes()).not.toContain('is-see-through');
  });

  it('with no room on the screen it keeps its place and lets a tap through to the screen; its own buttons keep theirs', async () => {
    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start, seeThrough: true }));
    await arrives(order('online_order.to_accept'));
    expect(layer().style.paddingTop).toBe('');
    expect(card().classes()).toContain('is-see-through');

    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'ActionArrival.vue'));
    expect(declaration(css, '.action-arrival.is-see-through', 'pointer-events')).toBe('none');
    expect(declaration(css, '.action-arrival.is-see-through ion-button', 'pointer-events')).toBe('auto');
  });

  it('places itself again when the window changes size', async () => {
    await arrives(order('online_order.to_accept'));
    const calls = clearance.placeClearOfControls.mock.calls.length;
    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start + 40, seeThrough: false }));
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(clearance.placeClearOfControls.mock.calls.length).toBeGreaterThan(calls);
    expect(layer().style.paddingTop).toBe('40px');
  });

  it('places itself again when the screen under it changes while it stays: another page has come on view', async () => {
    await arrives(order('online_order.to_accept'));
    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start + 40, seeThrough: false }));
    const next = document.createElement('div');
    document.body.append(next);
    next.dispatchEvent(new CustomEvent('ionViewDidEnter', { bubbles: false }));
    await new Promise((frame) => requestAnimationFrame(frame));
    await flushPromises();
    expect(layer().style.paddingTop).toBe('40px');
  });

  it('places each new card on its own: one with room does not keep the place of the one before', async () => {
    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start, seeThrough: true }));
    await arrives(order('online_order.to_accept'));
    expect(card().classes()).toContain('is-see-through');
    useActionCenter().settleArrival();
    await flushPromises();

    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start + 20, seeThrough: false }));
    await arrives(order('appointment.to_confirm'));
    expect(card().text()).toContain('1 order to accept');
    expect(card().classes()).not.toContain('is-see-through');
    expect(layer().style.paddingTop).toBe('20px');
  });
});
