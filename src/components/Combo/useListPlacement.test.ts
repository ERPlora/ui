import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { fakeFrames, frames, restoreWindow } from './__tests__/frames';
import { useListPlacement } from './useListPlacement';

beforeEach(fakeFrames);
afterEach(() => {
  vi.restoreAllMocks();
  restoreWindow();
  document.body.replaceChildren();
});

const boxOf = (top: number, bottom: number) => DOMRect.fromRect({ x: 16, y: top, width: 448, height: bottom - top });

/** A field from `top` to `bottom` px down a window `height` px tall, with a list placed beside it; `zoom`, the
 *  interface size the page is painted with. */
function setup(top: number, bottom: number, height = 800, zoom?: number) {
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true, writable: true });
  const field = document.createElement('div');
  if (zoom !== undefined) Object.defineProperty(field, 'currentCSSZoom', { value: zoom, configurable: true });
  const box = vi.spyOn(field, 'getBoundingClientRect').mockReturnValue(boxOf(top, bottom));
  const target = ref<HTMLElement | null>(field);
  const open = ref(false);
  let list!: ReturnType<typeof useListPlacement>;
  const host = mount(
    defineComponent({
      setup() {
        list = useListPlacement(() => target.value, open);
        return () => h('div');
      },
    }),
  );
  return { ...list, box, target, open, host };
}

function runFrames(): void {
  for (const cb of frames.splice(0)) cb(performance.now());
}

describe('useListPlacement: opening', () => {
  it('under the field: a gap below it, as tall as the room left down to the window’s edge', () => {
    const list = setup(100, 156);
    list.place(true);
    // 8 px of gap under the field and 8 px of edge: 800 − 156 − 16 = 628.
    expect(list.placement.value).toEqual({ side: 'bottom', room: 628, top: 164, bottom: 708 });
    expect(list.popoverStyle.value).toEqual({ '--max-height': '628px', '--combo-top': '164px', '--combo-bottom': 'auto' });
  });

  it('over the field when the room under it is short and there is more over it, ending a gap above it', () => {
    const list = setup(567, 646);
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'top', room: 551, top: 654, bottom: 241 });
    expect(list.popoverStyle.value).toEqual({ '--max-height': '551px', '--combo-top': 'auto', '--combo-bottom': '241px' });
  });

  it('under the field with room for about four options (240 px), even with more over it', () => {
    const list = setup(488, 544);
    list.place(true);
    expect(list.placement.value).toMatchObject({ side: 'bottom', room: 240 });
  });

  it('under the field when the room is short on both sides and shorter over it', () => {
    const list = setup(100, 156, 300);
    list.place(true);
    expect(list.placement.value).toMatchObject({ side: 'bottom', room: 128 });
  });

  it('only in the part of the window the person sees: the on-screen keyboard and the zoom leave the rest out', () => {
    const list = setup(60, 116);
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 20, height: 420.5 }, configurable: true });
    list.place(true);
    // Under it: 20 + 420.5 − 116 − 16, down to whole pixels. Over it: 60 − 20 − 16 = 24.
    expect(list.placement.value).toEqual({ side: 'bottom', room: 308, top: 124, bottom: 748 });
  });

  it('over the field, the room up to the top of what the person sees (the page zoomed and scrolled)', () => {
    const list = setup(380, 436);
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 100, height: 400 }, configurable: true });
    list.place(true);
    // Under it: 500 − 436 − 16 = 48. Over it: 380 − 100 − 16 = 264.
    expect(list.placement.value).toMatchObject({ side: 'top', room: 264 });
  });

  it('opened again with less room under the field, it moves over it even when the room there is what it had under it', () => {
    const list = setup(400, 456);
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'bottom', room: 328, top: 464, bottom: 408 });
    // The on-screen keyboard leaves nothing under the field: over it, 400 − 56 − 16 = 328, the room it had under it.
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 56, height: 400 }, configurable: true });
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'top', room: 328, top: 464, bottom: 408 });
  });

  it('without a field it stays where it was', () => {
    const list = setup(100, 156);
    list.target.value = null;
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'bottom', room: 0, top: 0, bottom: 0 });
  });
});

describe('useListPlacement: interface size', () => {
  // The browser measures in screen pixels; the list's place is written in the page's own CSS pixels, which a zoom on
  // <html> scales again. The same field, window and keyboard give the same placement at every interface size.
  it('at 120 %, the same place and room under the field as at 100 %', () => {
    const list = setup(120, 187.2, 960, 1.2);
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'bottom', room: 628, top: 164, bottom: 708 });
    expect(list.popoverStyle.value).toEqual({ '--max-height': '628px', '--combo-top': '164px', '--combo-bottom': 'auto' });
  });

  it('at 80 %, over the field, ending a gap above it', () => {
    const list = setup(452, 516, 640, 0.8);
    list.place(true);
    // Under it: 800 − 645 − 16 = 139, short. Over it: 565 − 16 = 549; it ends 800 − 565 + 8 = 243 from the bottom.
    expect(list.placement.value).toEqual({ side: 'top', room: 549, top: 653, bottom: 243 });
  });

  it('at 120 %, only in the part of the window the person sees', () => {
    const list = setup(72, 139.2, 960, 1.2);
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 24, height: 504.6 }, configurable: true });
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'bottom', room: 308, top: 124, bottom: 748 });
  });
});

// On an iPhone the app takes only what the on-screen keyboard leaves of the window, and the list is drawn inside the app:
// counted from the window's bottom, a list over its field went up past the top of the screen.
describe('useListPlacement: the app shorter than the window (the keyboard of an iPhone)', () => {
  /** The app and the part in view, from `top` to `bottom` px down the window. */
  function appBetween(top: number, bottom: number): void {
    const app = document.body.appendChild(document.createElement('ion-app'));
    vi.spyOn(app, 'getBoundingClientRect').mockReturnValue(boxOf(top, bottom));
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: top, height: bottom - top }, configurable: true });
  }

  it('over the field, the list ends a gap above it', () => {
    const list = setup(253, 309, 762);
    appBetween(0, 377);
    list.place(true);
    // From the app's bottom: 377 − 253 + 8.
    expect(list.placement.value).toMatchObject({ side: 'top', room: 237, bottom: 132 });
  });

  it('with the page panned under the keyboard, both places count from the app', () => {
    const list = setup(200, 256, 762);
    appBetween(120, 497);
    list.place(true);
    // Under the field: 256 + 8 − 120. Over it: 497 − 200 + 8.
    expect(list.placement.value).toEqual({ side: 'bottom', room: 225, top: 144, bottom: 305 });
  });

  it('at 120 %, in the page’s own pixels', () => {
    const list = setup(240, 307.2, 762, 1.2);
    appBetween(0, 384);
    list.place(true);
    // Over the field: 320 − 200 + 8.
    expect(list.placement.value).toMatchObject({ side: 'top', room: 184, bottom: 128 });
  });

  it('at 120 % with the page panned, where the app starts is counted in the page’s own pixels too', () => {
    const list = setup(240, 307.2, 762, 1.2);
    appBetween(120, 504);
    list.place(true);
    // Under the field: 256 + 8 − 100. Over it: 420 − 200 + 8.
    expect(list.placement.value).toEqual({ side: 'bottom', room: 148, top: 164, bottom: 228 });
  });
});

describe('useListPlacement: open', () => {
  it('a list taller than the room on its side moves where there is more room, and stays there while that holds', () => {
    const list = setup(420, 476);
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'bottom', room: 308, top: 484, bottom: 388 });
    list.body.value = { offsetHeight: 500 } as HTMLElement;
    list.place();
    expect(list.placement.value).toEqual({ side: 'top', room: 404, top: 484, bottom: 388 });
    // Taller than the room over the field too, but there is less under it: it stays.
    list.place();
    expect(list.placement.value.side).toBe('top');
    list.body.value = { offsetHeight: 64 } as HTMLElement;
    list.place();
    expect(list.placement.value.side).toBe('top');
  });

  it('a list that fits stays on its side, whatever the room on the other', () => {
    const list = setup(420, 476);
    list.place(true);
    list.body.value = { offsetHeight: 308 } as HTMLElement;
    list.place();
    expect(list.placement.value).toMatchObject({ side: 'bottom', room: 308 });
  });

  it('the on-screen keyboard showing up, with the field where it was, leaves less room', () => {
    const list = setup(100, 156);
    list.place(true);
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 0, height: 440 }, configurable: true });
    list.place();
    expect(list.placement.value).toEqual({ side: 'bottom', room: 268, top: 164, bottom: 708 });
  });

  it('over the field, a window that grows with the field where it was (the address bar hiding) moves where the list ends', () => {
    const list = setup(567, 646);
    list.place(true);
    expect(list.placement.value).toEqual({ side: 'top', room: 551, top: 654, bottom: 241 });
    Object.defineProperty(window, 'innerHeight', { value: 856, configurable: true, writable: true });
    list.place();
    // The same room over the field; its end, a gap over the field from the new bottom: 856 − 567 + 8 = 297.
    expect(list.placement.value).toEqual({ side: 'top', room: 551, top: 654, bottom: 297 });
  });

  it('the same place keeps the same placement, so nothing is painted again', () => {
    const list = setup(100, 156);
    list.place(true);
    const before = list.placement.value;
    list.place();
    expect(list.placement.value).toBe(before);
  });
});

describe('useListPlacement: following', () => {
  it('places the list again on every frame while open, and stops at the first frame once closed', () => {
    const list = setup(100, 156);
    list.open.value = true;
    list.place(true);
    list.startFollowing();
    expect(frames).toHaveLength(1);
    // The form scrolls the field up.
    list.box.mockReturnValue(boxOf(60, 116));
    runFrames();
    expect(list.placement.value).toEqual({ side: 'bottom', room: 668, top: 124, bottom: 748 });
    expect(frames, 'it asks for the next frame').toHaveLength(1);
    list.open.value = false;
    list.box.mockReturnValue(boxOf(100, 156));
    runFrames();
    expect(list.placement.value.top, 'a frame once closed does not measure').toBe(124);
    expect(frames).toHaveLength(0);
  });

  it('starting again cancels the frame already asked, and stopping cancels it once', () => {
    const list = setup(100, 156);
    list.open.value = true;
    list.startFollowing();
    list.startFollowing();
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(1);
    list.stopFollowing();
    list.stopFollowing();
    expect(vi.mocked(window.cancelAnimationFrame).mock.calls).toEqual([[1], [2]]);
  });

  it('stops following when the component around it goes away', () => {
    const list = setup(100, 156);
    list.open.value = true;
    list.startFollowing();
    list.host.unmount();
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(1);
  });
});
