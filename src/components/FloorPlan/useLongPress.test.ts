// A press held with the finger answers on its own clock: iPhones and iPads never send `contextmenu`, and where Android
// does it is the same press.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, mergeProps, toHandlers } from 'vue';

import { useLongPress } from './useLongPress';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function pressable() {
  const held: string[] = [];
  const clicked: string[] = [];
  const Row = defineComponent({
    setup() {
      const press = useLongPress<string>((id) => held.push(id));
      return () => ['a', 'b'].map((id) => h('button', mergeProps({ id, onClick: () => clicked.push(id) }, toHandlers(press(id))), id));
    },
  });
  const wrapper = mount(Row, { attachTo: document.body });
  const send = (event: Event, id = 'a') => {
    wrapper.find(`#${id}`).element.dispatchEvent(event);
    return event;
  };
  const pointer = (type: string, init: PointerEventInit = {}, id = 'a') =>
    send(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: 50, clientY: 50, ...init }), id);
  const menu = () => send(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  const click = (id = 'a') => send(new MouseEvent('click', { bubbles: true, detail: 1 }), id);
  return { wrapper, held, clicked, pointer, menu, click, send };
}

describe('useLongPress', () => {
  it('a finger held half a second answers before it lifts, and lifting it is no tap', () => {
    const p = pressable();
    p.pointer('pointerdown');
    vi.advanceTimersByTime(499);
    expect(p.held).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(p.held).toEqual(['a']);
    p.pointer('pointerup');
    p.click();
    expect(p.clicked).toEqual([]);
  });

  it('the lift presses nothing of the window that opened under the finger, and the next tap there does', () => {
    const p = pressable();
    const opened = document.body.appendChild(document.createElement('button'));
    const pressed = vi.fn();
    opened.addEventListener('click', pressed);
    p.pointer('pointerdown');
    vi.advanceTimersByTime(500);
    p.pointer('pointerup');
    opened.click();
    expect(pressed).not.toHaveBeenCalled();
    opened.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }));
    opened.click();
    expect(pressed).toHaveBeenCalledTimes(1);
    opened.remove();
  });

  it('the tap after a hold is a tap again, there or on another', () => {
    const p = pressable();
    p.pointer('pointerdown');
    vi.advanceTimersByTime(500);
    p.pointer('pointerup');
    for (const id of ['b', 'a']) {
      p.pointer('pointerdown', {}, id);
      p.pointer('pointerup', {}, id);
      p.click(id);
    }
    expect(p.clicked).toEqual(['b', 'a']);
    expect(p.held).toEqual(['a']);
  });

  it('a short tap is only a tap', () => {
    const p = pressable();
    p.pointer('pointerdown');
    vi.advanceTimersByTime(200);
    p.pointer('pointerup');
    p.click();
    vi.advanceTimersByTime(1000);
    expect([p.held, p.clicked]).toEqual([[], ['a']]);
  });

  it.each([
    ['the finger drags', 'pointermove', { clientX: 50, clientY: 61 }],
    ['the browser takes the touch to scroll', 'pointercancel', {}],
    ['a second finger touches', 'pointerdown', { pointerId: 2, isPrimary: false }],
  ])('does not answer when %s', (_what, type, init) => {
    const p = pressable();
    p.pointer('pointerdown');
    vi.advanceTimersByTime(200);
    p.pointer(type, init);
    vi.advanceTimersByTime(1000);
    expect(p.held).toEqual([]);
  });

  it('the tremble of a finger does not break the hold', () => {
    const p = pressable();
    p.pointer('pointerdown');
    p.pointer('pointermove', { clientX: 56, clientY: 45 });
    vi.advanceTimersByTime(500);
    expect(p.held).toEqual(['a']);
  });

  it.each([
    ['before', 400],
    ['after', 500],
  ])('on Android, where the browser says it too %s the half second, it answers once and the browser’s menu stays away', (_when, ms) => {
    const p = pressable();
    p.pointer('pointerdown');
    vi.advanceTimersByTime(ms);
    expect(p.menu().defaultPrevented).toBe(true);
    vi.advanceTimersByTime(1000);
    p.pointer('pointerup');
    p.click();
    expect([p.held, p.clicked]).toEqual([['a'], []]);
  });

  it('a right click or the menu key answers at once; a mouse button held down does not', () => {
    const p = pressable();
    p.pointer('pointerdown', { pointerType: 'mouse' });
    vi.advanceTimersByTime(1000);
    expect(p.held).toEqual([]);
    p.pointer('pointerup', { pointerType: 'mouse' });
    p.click();
    expect(p.clicked).toEqual(['a']);
    expect(p.menu().defaultPrevented).toBe(true);
    expect(p.held).toEqual(['a']);
  });

  it('a key pressed after a hold does its own thing', () => {
    const p = pressable();
    p.pointer('pointerdown');
    vi.advanceTimersByTime(500);
    p.pointer('pointerup');
    p.send(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    p.click();
    p.menu();
    expect([p.held, p.clicked]).toEqual([['a', 'a'], ['a']]);
  });

  it('answers nothing once its screen is gone', () => {
    const p = pressable();
    p.pointer('pointerdown');
    p.wrapper.unmount();
    vi.advanceTimersByTime(1000);
    expect(p.held).toEqual([]);
  });
});
