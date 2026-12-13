import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { triggerRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./toast-anchor', () => import('../components/__tests__/toast-anchor-stub'));
const clearance = vi.hoisted(() => ({ clearOfControls: vi.fn<(room: StackRoom, toasts: Element[]) => number | undefined>() }));
vi.mock('./toast-clearance', () => ({ clearOfControls: clearance.clearOfControls }));

import { componentCss, declaration } from '../components/__tests__/themeContrast';
import { anchorBar } from '../components/__tests__/toast-anchor-stub';
import { createShellI18n } from './i18n';
import { toast, toastSuccess } from './toast';
import type { StackRoom } from './toast-clearance';
import { useToasts } from './toast-store';
import ToastStack from './ToastStack.vue';

let wrapper: VueWrapper | undefined;

/** The room both stacks span, as their CSS lays it out: 12 px under the top of the window, 16 px over its foot. */
const ROOM_TOP = 12;
let roomBottom = () => window.innerHeight - 16;
/** How far a stack may move from its edge to clear the controls under it. */
const SHORT_STRETCH = 120;

const stackAt = (edge: 'bottom' | 'top') => wrapper!.get(`[data-testid="toast-stack"][data-position="${edge}"]`);
const paddingOf = (edge: 'bottom' | 'top') => (stackAt(edge).element as HTMLElement).style.getPropertyValue(`padding-${edge}`);

/** A toast shown as a screen shows one, and the bar read a frame later, as `useToastAnchor` reads it. */
async function shown(bar?: HTMLElement): Promise<void> {
  toastSuccess('Link copied');
  await flushPromises();
  anchorBar.value = bar;
  triggerRef(anchorBar);
  await flushPromises();
}

/** A toast shown at the top edge, and the frame after it, once what it came with has changed the screen. */
async function shownOnTop(): Promise<void> {
  toastSuccess('Round 2 sent to the kitchen', { position: 'top' });
  await flushPromises();
  await new Promise((frame) => requestAnimationFrame(frame));
  await flushPromises();
}

function footer(top: number): HTMLElement {
  const bar = document.createElement('ion-footer');
  bar.getBoundingClientRect = () => ({ top }) as DOMRect;
  return bar;
}

const lastRoom = (edge: 'bottom' | 'top') => clearance.clearOfControls.mock.calls.filter(([room]) => room.edge === edge).at(-1);

beforeEach(() => {
  const unstubbed = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.matches('[data-testid="toast-stack"]')) return DOMRect.fromRect({ x: 0, y: ROOM_TOP, width: window.innerWidth, height: roomBottom() - ROOM_TOP });
    return unstubbed.call(this);
  });
  clearance.clearOfControls.mockImplementation((room) => room.start);
  wrapper = mount(ToastStack, { global: { plugins: [createShellI18n({ locale: 'en' })] }, attachTo: document.body });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  const stack = useToasts();
  for (const each of [...stack.bottom.value, ...stack.top.value]) stack.dismiss(each.id);
  anchorBar.value = undefined;
  clearance.clearOfControls.mockReset();
  roomBottom = () => window.innerHeight - 16;
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('ToastStack: above the bottom bar of the screen on view', () => {
  it('sits above the bar, and on the edge when the screen has none', async () => {
    await shown(footer(window.innerHeight - 68));
    expect(paddingOf('bottom')).toBe('64px');
    await shown();
    expect(paddingOf('bottom')).toBe('');
  });

  it('moves above the bar once it is read, a frame after the toast came', async () => {
    toastSuccess('Saved');
    await flushPromises();
    expect(paddingOf('bottom')).toBe('');
    anchorBar.value = footer(window.innerHeight - 68);
    await flushPromises();
    expect(paddingOf('bottom')).toBe('64px');
  });
});

// Online orders › Settings in a tablet held sideways: «Link copied» sat at the foot of the window on «Print QR» and
// «Download QR», and the tap meant for «Download QR» touched the toast. In the sheet of a quote, «Row removed · Undo»
// sat on «Save».
describe('ToastStack: clear of the controls of the screen', () => {
  it('rises from the foot of its room to where the screen has room for it', async () => {
    clearance.clearOfControls.mockImplementation((room) => (room.edge === 'bottom' ? room.start - 100 : room.start));
    await shown();
    expect(lastRoom('bottom')?.[0]).toMatchObject({ edge: 'bottom', start: roomBottom() });
    expect(paddingOf('bottom')).toBe('100px');
  });

  // With a list of thirty products or the point of sale full, the only room clear of controls was under the bar at the
  // top: the toast at the bottom went up there, onto the toast at the top edge, and a tap on its «Undo» fell on the
  // other toast. A stack moves past the controls at its edge (a bar of buttons, the cart's floating button), no further.
  it('moves from its edge a short stretch at most: past it nothing counts as room for it', async () => {
    await shown();
    await shownOnTop();
    expect(lastRoom('bottom')?.[0]).toMatchObject({ start: roomBottom(), limit: roomBottom() - SHORT_STRETCH });
    expect(lastRoom('top')?.[0]).toMatchObject({ start: ROOM_TOP, limit: ROOM_TOP + SHORT_STRETCH });
  });

  it('never into the half of its room where the other stack stands, however short the window', async () => {
    roomBottom = () => ROOM_TOP + 200;
    await shown();
    await shownOnTop();
    expect(lastRoom('bottom')?.[0]).toMatchObject({ start: ROOM_TOP + 200, limit: ROOM_TOP + 100 });
    expect(lastRoom('top')?.[0]).toMatchObject({ start: ROOM_TOP, limit: ROOM_TOP + 100 });
  });

  it('rises from above the bottom bar, never back onto it', async () => {
    clearance.clearOfControls.mockImplementation((room) => room.start - 50);
    await shown(footer(window.innerHeight - 68));
    expect(lastRoom('bottom')?.[0]).toMatchObject({ start: window.innerHeight - 80 });
    expect(paddingOf('bottom')).toBe('114px');
  });

  it('at the top edge goes down from the top of its room to where the screen has room for it', async () => {
    clearance.clearOfControls.mockImplementation((room) => (room.edge === 'top' ? room.start + 60 : room.start));
    await shownOnTop();
    expect(lastRoom('top')?.[0]).toMatchObject({ edge: 'top', start: ROOM_TOP });
    expect(paddingOf('top')).toBe('60px');
  });

  it('looks through both stacks of toasts to see what lies under it', async () => {
    await shown();
    const toasts = lastRoom('bottom')![1];
    expect(toasts).toHaveLength(2);
    for (const edge of ['bottom', 'top'] as const) expect(toasts).toContain(stackAt(edge).element);
  });

  it('places itself again when the window changes size', async () => {
    await shown();
    const calls = clearance.clearOfControls.mock.calls.length;
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(clearance.clearOfControls.mock.calls.length).toBeGreaterThan(calls);
  });

  it('with no room on the screen it keeps its place and lets a tap through to the screen; its own buttons keep theirs', async () => {
    clearance.clearOfControls.mockImplementation(() => undefined);
    await shown(footer(window.innerHeight - 68));
    expect(paddingOf('bottom')).toBe('64px');
    expect(stackAt('bottom').classes()).toContain('is-see-through');
    await shownOnTop();
    expect(stackAt('top').classes()).toContain('is-see-through');

    clearance.clearOfControls.mockImplementation((room) => room.start);
    toast({ message: 'Row removed', action: { label: 'Undo', run: () => {} } });
    await flushPromises();
    triggerRef(anchorBar);
    await flushPromises();
    expect(stackAt('bottom').classes()).not.toContain('is-see-through');

    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'ToastStack.vue'));
    expect(declaration(css, '.ep-toast-stack.is-see-through .ep-toast-stack__list', 'pointer-events')).toBe('none');
    expect(declaration(css, '.ep-toast-stack.is-see-through .ep-toast :deep(ion-button)', 'pointer-events')).toBe('auto');
  });
});
