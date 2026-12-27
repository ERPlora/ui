import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { triggerRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./toast-anchor', () => import('../components/__tests__/toast-anchor-stub'));
const clearance = vi.hoisted(() => ({
  placeClearOfControls: vi.fn<(room: NoticeRoom, middle: number, own: readonly Element[]) => Placement>(),
}));
vi.mock('./toast-clearance', () => ({ placeClearOfControls: clearance.placeClearOfControls }));

import { componentCss, declaration } from '../components/__tests__/themeContrast';
import { anchorBar } from '../components/__tests__/toast-anchor-stub';
import { createShellI18n } from './i18n';
import { toast, toastSuccess } from './toast';
import type { NoticeRoom, Placement } from './toast-clearance';
import { useToasts } from './toast-store';
import ToastStack from './ToastStack.vue';

let wrapper: VueWrapper | undefined;

/** The room both stacks span, as their CSS lays it out: 12 px under the top of the window, 16 px over its foot. */
const ROOM_TOP = 12;
let roomBottom = () => window.innerHeight - 16;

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

const lastRoom = (edge: 'bottom' | 'top') => clearance.placeClearOfControls.mock.calls.filter(([room]) => room.edge === edge).at(-1);
const stays = (room: NoticeRoom, by = 0): Placement => ({ at: room.edge === 'top' ? room.start + by : room.start - by, seeThrough: false });

beforeEach(() => {
  const unstubbed = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.matches('[data-testid="toast-stack"]')) return DOMRect.fromRect({ x: 0, y: ROOM_TOP, width: window.innerWidth, height: roomBottom() - ROOM_TOP });
    return unstubbed.call(this);
  });
  clearance.placeClearOfControls.mockImplementation((room) => stays(room));
  wrapper = mount(ToastStack, { global: { plugins: [createShellI18n({ locale: 'en' })] }, attachTo: document.body });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  const stack = useToasts();
  for (const each of [...stack.bottom.value, ...stack.top.value]) stack.dismiss(each.id);
  anchorBar.value = undefined;
  clearance.placeClearOfControls.mockReset();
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
    clearance.placeClearOfControls.mockImplementation((room) => stays(room, room.edge === 'bottom' ? 100 : 0));
    await shown();
    expect(lastRoom('bottom')?.[0]).toMatchObject({ edge: 'bottom', start: roomBottom() });
    expect(paddingOf('bottom')).toBe('100px');
  });

  // With a list of thirty products or the point of sale full, the only room clear of controls was under the bar at the
  // top: the toast at the bottom went up there, onto the toast at the top edge, and a tap on its «Undo» fell on the
  // other toast. The rule of every notice keeps it a short stretch from where it stands and out of the other half.
  it('gives the rule its edge and the middle of its room, which neither stack passes, however short the window', async () => {
    roomBottom = () => ROOM_TOP + 200;
    await shown();
    await shownOnTop();
    expect(lastRoom('bottom')?.slice(0, 2)).toEqual([expect.objectContaining({ start: ROOM_TOP + 200 }), ROOM_TOP + 100]);
    expect(lastRoom('top')?.slice(0, 2)).toEqual([expect.objectContaining({ start: ROOM_TOP }), ROOM_TOP + 100]);
  });

  it('rises from above the bottom bar, never back onto it', async () => {
    clearance.placeClearOfControls.mockImplementation((room) => stays(room, 50));
    await shown(footer(window.innerHeight - 68));
    expect(lastRoom('bottom')?.[0]).toMatchObject({ start: window.innerHeight - 80 });
    expect(paddingOf('bottom')).toBe('114px');
  });

  it('at the top edge goes down from the top of its room to where the screen has room for it', async () => {
    clearance.placeClearOfControls.mockImplementation((room) => stays(room, room.edge === 'top' ? 60 : 0));
    await shownOnTop();
    expect(lastRoom('top')?.[0]).toMatchObject({ edge: 'top', start: ROOM_TOP });
    expect(paddingOf('top')).toBe('60px');
  });

  it('looks through both stacks of toasts to see what lies under it', async () => {
    await shown();
    const toasts = lastRoom('bottom')![2];
    expect(toasts).toHaveLength(2);
    for (const edge of ['bottom', 'top'] as const) expect(toasts).toContain(stackAt(edge).element);
  });

  // A notice that stays, placed on Appointments › Recurring, kept its place on Sales › Settings and took the tap meant
  // for «Save». The bottom stack is placed again with the bar it reads then (toast-anchor.ts).
  it('at the top edge places itself again when the screen under it changes, and not with no toast there', async () => {
    const next = document.createElement('div');
    document.body.append(next);
    const comesOnView = async () => {
      next.dispatchEvent(new CustomEvent('ionViewDidEnter', { bubbles: false }));
      await new Promise((frame) => requestAnimationFrame(frame));
      await flushPromises();
    };
    await comesOnView();
    expect(lastRoom('top')).toBeUndefined();

    await shownOnTop();
    clearance.placeClearOfControls.mockImplementation((room) => stays(room, room.edge === 'top' ? 60 : 0));
    await comesOnView();
    expect(paddingOf('top')).toBe('60px');
  });

  it('places itself again when the window changes size', async () => {
    await shown();
    const calls = clearance.placeClearOfControls.mock.calls.length;
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(clearance.placeClearOfControls.mock.calls.length).toBeGreaterThan(calls);
  });

  it('with no room on the screen it keeps its place and lets a tap through to the screen; its own buttons keep theirs', async () => {
    clearance.placeClearOfControls.mockImplementation((room) => ({ at: room.start, seeThrough: true }));
    await shown(footer(window.innerHeight - 68));
    expect(paddingOf('bottom')).toBe('64px');
    expect(stackAt('bottom').classes()).toContain('is-see-through');
    await shownOnTop();
    expect(stackAt('top').classes()).toContain('is-see-through');

    clearance.placeClearOfControls.mockImplementation((room) => stays(room));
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
