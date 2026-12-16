import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { DOUBLE_TAP_MS, DOUBLE_TAP_SLOP, useDoubleTapShield } from './useDoubleTapShield';

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** A finger's tap (or a mouse click) at a point of the screen, stamped with the moment the finger touched it. */
const tap = (x: number, y: number) => new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1, clientX: x, clientY: y });

/** A tap at a point of the screen, as the browser sends it. */
function tapAt(el: Element, x: number, y: number): void {
  el.dispatchEvent(tap(x, y));
}

/** Two buttons: «move» changes the layout (as the filters panel opening or closing), «under» is what lands under the finger. */
function mountProbe() {
  const layout = ref(0);
  const moved = vi.fn(() => {
    layout.value += 1;
  });
  const under = vi.fn();
  const Probe = defineComponent({
    setup() {
      useDoubleTapShield(() => layout.value);
      return () => h('div', [h('button', { class: 'move', onClick: moved }), h('button', { class: 'under', onClick: under })]);
    },
  });
  const wrapper = mount(Probe, { attachTo: document.body });
  const move = wrapper.element.querySelector('.move')!;
  const below = wrapper.element.querySelector('.under')!;
  return { wrapper, move, below, moved, under };
}

/** The clock of the page at `ms`: each tap is stamped with it when the finger touches. */
const clockAt = (ms: number) => vi.spyOn(performance, 'now').mockReturnValue(ms);

describe('useDoubleTapShield', () => {
  it('the repeated tap of a double tap on the spot where the layout just moved reaches nothing', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 600, 700);
    clockAt(1150);
    tapAt(p.below, 600, 700);
    expect(p.moved).toHaveBeenCalledTimes(1);
    expect(p.under).not.toHaveBeenCalled();
  });

  it('a repeated tap the page only gets to late, busy redrawing the list, is still the second tap of the double tap', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 600, 700);
    clockAt(1200);
    const second = tap(600, 700);
    clockAt(1000 + DOUBLE_TAP_MS + 400);
    p.below.dispatchEvent(second);
    expect(p.under).not.toHaveBeenCalled();
  });

  it('a third tap of the same burst reaches nothing either', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 600, 700);
    clockAt(1150);
    tapAt(p.below, 600, 700);
    clockAt(1300);
    tapAt(p.below, 610, 705);
    expect(p.under).not.toHaveBeenCalled();
  });

  it('within the double-tap slop the second tap is still the same spot; beyond it, a tap of its own', () => {
    const near = mountProbe();
    clockAt(1000);
    tapAt(near.move, 600, 700);
    tapAt(near.below, 600 + DOUBLE_TAP_SLOP, 700);
    expect(near.under).not.toHaveBeenCalled();
    near.wrapper.unmount();

    const far = mountProbe();
    tapAt(far.move, 600, 700);
    tapAt(far.below, 600 + DOUBLE_TAP_SLOP + 1, 700);
    expect(far.under).toHaveBeenCalledTimes(1);
    far.wrapper.unmount();

    const below = mountProbe();
    tapAt(below.move, 600, 700);
    tapAt(below.below, 600, 700 + DOUBLE_TAP_SLOP + 1);
    expect(below.under).toHaveBeenCalledTimes(1);
  });

  it('after a tap of its own elsewhere, a double tap there that moves nothing is left alone', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 600, 700);
    clockAt(1100);
    tapAt(p.below, 100, 100);
    clockAt(1200);
    tapAt(p.below, 100, 100);
    expect(p.under).toHaveBeenCalledTimes(2);
  });

  it('once the gap of a double tap has passed, a tap on the same spot reaches what is there', () => {
    const inTime = mountProbe();
    clockAt(1000);
    tapAt(inTime.move, 600, 700);
    clockAt(1000 + DOUBLE_TAP_MS - 1);
    tapAt(inTime.below, 600, 700);
    expect(inTime.under).not.toHaveBeenCalled();
    inTime.wrapper.unmount();

    const late = mountProbe();
    clockAt(5000);
    tapAt(late.move, 600, 700);
    clockAt(5000 + DOUBLE_TAP_MS);
    tapAt(late.below, 600, 700);
    expect(late.under).toHaveBeenCalledTimes(1);
  });

  it('a double tap that moves nothing is left alone', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.below, 600, 700);
    clockAt(1150);
    tapAt(p.below, 600, 700);
    expect(p.under).toHaveBeenCalledTimes(2);
  });

  it('a click from the keyboard is no tap: it always reaches its button', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 0, 0);
    clockAt(1100);
    p.below.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(p.under).toHaveBeenCalledTimes(1);
  });

  it('the swallowed tap does not follow the link or submit the form under it', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 600, 700);
    const second = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 600, clientY: 700 });
    p.below.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(true);
  });

  it('gone with its component: a page without the table swallows nothing', () => {
    const p = mountProbe();
    clockAt(1000);
    tapAt(p.move, 600, 700);
    p.wrapper.unmount();
    const elsewhere = document.body.appendChild(document.createElement('button'));
    const reached = vi.fn();
    elsewhere.addEventListener('click', reached);
    tapAt(elsewhere, 600, 700);
    expect(reached).toHaveBeenCalledTimes(1);
  });
});
