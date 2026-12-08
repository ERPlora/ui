// `useFileDrop`: while it is on and its page is on screen, files dragged from the computer are taken anywhere on the
// page, which says so while they are over it; one taker per page, and nothing listens while it is off.
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useFileDrop } from './useFileDrop';

type DragType = 'dragenter' | 'dragover' | 'dragleave' | 'drop';

interface Fake {
  types: string[];
  files: File[];
  dropEffect: string;
}

const invoice = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });
const mounted: VueWrapper[] = [];

/** A drag event as Chrome sends it, fired at `target` and bubbling up to the window. */
function fire(target: Element, type: DragType, transfer: Partial<Fake> = {}): { event: Event; transfer: Fake } {
  const data: Fake = { types: ['Files'], files: [invoice], dropEffect: 'none', ...transfer };
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(event, 'dataTransfer', { value: data });
  target.dispatchEvent(event);
  return { event, transfer: data };
}

/** The app's menu beside a page whose header sits above the element that takes the drop. */
function page(options: { enabled?: boolean; hidden?: boolean } = {}) {
  const onFiles = vi.fn();
  const enabled = ref(options.enabled ?? true);
  const Probe = defineComponent({
    setup() {
      const { dropping } = useFileDrop(useTemplateRef<HTMLElement>('anchor'), { enabled, onFiles });
      return () => h('section', { ref: 'anchor', 'data-dropping': String(dropping.value) }, [
        h('p', { class: 'row' }, 'row'),
        h('p', { class: 'other-row' }, 'other row'),
      ]);
    },
  });
  const menu = document.createElement('ion-menu');
  const root = document.createElement('div');
  root.className = options.hidden ? 'ion-page ion-page-hidden' : 'ion-page';
  const header = document.createElement('ion-header');
  const anchor = document.createElement('div');
  root.append(header, anchor);
  document.body.append(menu, root);
  const wrapper = mount(Probe, { attachTo: anchor });
  mounted.push(wrapper);
  return {
    wrapper, onFiles, enabled, menu, header,
    row: () => wrapper.find('.row').element,
    otherRow: () => wrapper.find('.other-row').element,
    dropping: () => wrapper.find('section').attributes('data-dropping') === 'true',
  };
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  document.body.innerHTML = '';
});

describe('useFileDrop', () => {
  it.each(['row', 'header', 'menu'] as const)('shows that files dragged over the %s are taken, and lets them be copied', async (where) => {
    const p = page();
    const target = where === 'row' ? p.row() : p[where];
    expect(fire(target, 'dragenter').event.defaultPrevented).toBe(true);
    const { event, transfer } = fire(target, 'dragover');
    await nextTick();
    expect(event.defaultPrevented).toBe(true);
    expect(transfer.dropEffect).toBe('copy');
    expect(p.dropping()).toBe(true);
  });

  it('hands over every file dropped anywhere on the page and stops showing it', async () => {
    const p = page();
    const second = new File(['%PDF'], 'receipt.pdf', { type: 'application/pdf' });
    fire(p.menu, 'dragenter');
    const { event } = fire(p.menu, 'drop', { files: [invoice, second] });
    await nextTick();
    expect(event.defaultPrevented).toBe(true);
    expect(p.onFiles).toHaveBeenCalledWith([invoice, second]);
    expect(p.dropping()).toBe(false);
  });

  it('keeps showing it while the files move from one element to another', async () => {
    const p = page();
    fire(p.row(), 'dragenter');
    fire(p.header, 'dragenter');
    fire(p.row(), 'dragleave');
    await nextTick();
    expect(p.dropping()).toBe(true);
  });

  it('stops showing it when the files leave the window or the drag is let go with Escape', async () => {
    const p = page();
    fire(p.row(), 'dragenter');
    fire(p.row(), 'dragleave');
    await nextTick();
    expect(p.dropping()).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('leaves alone a drag that carries no files, like a row moved inside the page', () => {
    const p = page();
    const over = fire(p.row(), 'dragover', { types: ['text/plain'] }).event;
    const dropped = fire(p.row(), 'drop', { types: ['text/plain'], files: [] }).event;
    expect(over.defaultPrevented).toBe(false);
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('does nothing while it is off, and takes files again once it is on', async () => {
    const p = page({ enabled: false });
    fire(p.row(), 'dragenter');
    const dropped = fire(p.row(), 'drop').event;
    await nextTick();
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.dropping()).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
    p.enabled.value = true;
    fire(p.row(), 'drop');
    expect(p.onFiles).toHaveBeenCalledWith([invoice]);
  });

  it('does not listen on the window while it is off', () => {
    const listening = vi.spyOn(window, 'addEventListener');
    const leaving = vi.spyOn(window, 'removeEventListener');
    const drags = (spy: typeof listening) => spy.mock.calls.map(([type]) => type).filter((type) => /^drag|^drop$/.test(type));
    try {
      const p = page({ enabled: false });
      expect(drags(listening)).toEqual([]);
      p.enabled.value = true;
      expect(drags(listening)).toEqual(['dragenter', 'dragover', 'dragleave', 'drop']);
      p.enabled.value = false;
      expect(drags(leaving)).toEqual(['dragenter', 'dragover', 'dragleave', 'drop']);
    } finally {
      listening.mockRestore();
      leaving.mockRestore();
    }
  });

  it('does nothing while its page is hidden behind the one on screen', () => {
    const p = page({ hidden: true });
    const dropped = fire(p.menu, 'drop').event;
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('with two on the page, the first turned on takes the files, and the other once the first is gone', async () => {
    const first = page();
    const second = page();
    fire(first.row(), 'dragenter');
    await nextTick();
    expect([first.dropping(), second.dropping()]).toEqual([true, false]);
    fire(first.row(), 'drop');
    expect(first.onFiles).toHaveBeenCalledTimes(1);
    expect(second.onFiles).not.toHaveBeenCalled();
    first.wrapper.unmount();
    fire(second.row(), 'drop');
    expect(second.onFiles).toHaveBeenCalledTimes(1);
  });

  it('a page hidden behind the one on screen does not keep the files from the one on screen', () => {
    const behind = page({ hidden: true });
    const onScreen = page();
    fire(onScreen.row(), 'drop');
    expect(behind.onFiles).not.toHaveBeenCalled();
    expect(onScreen.onFiles).toHaveBeenCalledWith([invoice]);
  });

  it('stops listening once the element is gone', () => {
    const p = page();
    const { menu } = p;
    p.wrapper.unmount();
    mounted.splice(0);
    const dropped = fire(menu, 'drop').event;
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });
});
