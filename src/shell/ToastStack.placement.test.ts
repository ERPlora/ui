import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { triggerRef, type ShallowRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const anchor = vi.hoisted(() => ({ bar: undefined as unknown as ShallowRef<HTMLElement | undefined> }));
vi.mock('./toast-anchor', async () => {
  const { shallowRef } = await import('vue');
  anchor.bar = shallowRef<HTMLElement>();
  return { useToastAnchor: () => anchor.bar };
});
const clearance = vi.hoisted(() => ({ clearFloor: vi.fn<(room: { floor: number }, toasts: Element[]) => number | undefined>() }));
vi.mock('./toast-clearance', () => ({ clearFloor: clearance.clearFloor }));

import { componentCss, declaration } from '../components/__tests__/themeContrast';
import { createShellI18n } from './i18n';
import { toast, toastSuccess } from './toast';
import { useToasts } from './toast-store';
import ToastStack from './ToastStack.vue';

let wrapper: VueWrapper | undefined;

const bottomStack = () => wrapper!.get('[data-testid="toast-stack"][data-position="bottom"]');
const bottomOf = () => (bottomStack().element as HTMLElement).style.bottom;

/** A toast shown as a screen shows one, and the bar read a frame later, as `useToastAnchor` reads it. */
async function shown(bar?: HTMLElement): Promise<void> {
  toastSuccess('Link copied');
  await flushPromises();
  anchor.bar.value = bar;
  triggerRef(anchor.bar);
  await flushPromises();
}

function footer(top: number): HTMLElement {
  const bar = document.createElement('ion-footer');
  bar.getBoundingClientRect = () => ({ top }) as DOMRect;
  return bar;
}

beforeEach(() => {
  clearance.clearFloor.mockImplementation((room) => room.floor);
  wrapper = mount(ToastStack, { global: { plugins: [createShellI18n({ locale: 'en' })] }, attachTo: document.body });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  const stack = useToasts();
  for (const each of [...stack.bottom.value, ...stack.top.value]) stack.dismiss(each.id);
  anchor.bar.value = undefined;
  clearance.clearFloor.mockReset();
  document.body.innerHTML = '';
});

describe('ToastStack: above the bottom bar of the screen on view', () => {
  it('sits above the bar, and on the edge when the screen has none', async () => {
    await shown(footer(window.innerHeight - 68));
    expect(bottomOf()).toBe('80px');
    await shown();
    expect(bottomOf()).toBe('');
  });

  it('moves above the bar once it is read, a frame after the toast came', async () => {
    toastSuccess('Saved');
    await flushPromises();
    expect(bottomOf()).toBe('');
    anchor.bar.value = footer(window.innerHeight - 68);
    await flushPromises();
    expect(bottomOf()).toBe('80px');
  });
});

// Online orders › Settings in a tablet held sideways: «Link copied» sat at the foot of the window on «Print QR» and
// «Download QR», and the tap meant for «Download QR» touched the toast. In the sheet of a quote, «Row removed · Undo»
// sat on «Save».
describe('ToastStack: clear of the controls of the screen', () => {
  it('rises from the foot of the window to where the screen has room for it', async () => {
    clearance.clearFloor.mockImplementation(() => window.innerHeight - 150);
    await shown();
    expect(clearance.clearFloor).toHaveBeenLastCalledWith(expect.objectContaining({ floor: window.innerHeight }), expect.anything());
    expect(bottomOf()).toBe('150px');
  });

  it('rises from above the bottom bar, never back onto it', async () => {
    clearance.clearFloor.mockImplementation((room) => room.floor - 50);
    await shown(footer(window.innerHeight - 68));
    expect(clearance.clearFloor).toHaveBeenLastCalledWith(expect.objectContaining({ floor: window.innerHeight - 80 }), expect.anything());
    expect(bottomOf()).toBe('130px');
  });

  it('looks through both stacks of toasts to see what lies under it', async () => {
    await shown();
    const toasts = clearance.clearFloor.mock.lastCall![1];
    expect(toasts).toHaveLength(2);
    for (const edge of ['bottom', 'top']) {
      expect(toasts).toContain(wrapper!.get(`[data-testid="toast-stack"][data-position="${edge}"]`).element);
    }
  });

  it('places itself again when the window changes size', async () => {
    await shown();
    const calls = clearance.clearFloor.mock.calls.length;
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(clearance.clearFloor.mock.calls.length).toBe(calls + 1);
  });

  it('with no room on the screen it keeps its floor and lets a tap through to the screen; its own buttons keep theirs', async () => {
    clearance.clearFloor.mockImplementation(() => undefined);
    await shown(footer(window.innerHeight - 68));
    expect(bottomOf()).toBe('80px');
    expect(bottomStack().classes()).toContain('is-see-through');

    clearance.clearFloor.mockImplementation((room) => room.floor);
    toast({ message: 'Row removed', action: { label: 'Undo', run: () => {} } });
    await flushPromises();
    triggerRef(anchor.bar);
    await flushPromises();
    expect(bottomStack().classes()).not.toContain('is-see-through');

    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'ToastStack.vue'));
    expect(declaration(css, '.ep-toast-stack.is-see-through .ep-toast-stack__list', 'pointer-events')).toBe('none');
    expect(declaration(css, '.ep-toast-stack.is-see-through .ep-toast :deep(ion-button)', 'pointer-events')).toBe('auto');
  });
});
