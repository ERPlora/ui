// A tablet often repeats a tap about 0.15 s after the first, on the same spot. When the first tap changed what is under
// the finger (a sheet that shrank, a list whose next row moved up), the repeat landed on whatever was there by then: the
// backdrop that asks «Discard changes?», the ✕ of the next payment taken.
import { afterEach, describe, expect, it } from 'vitest';

import { DOUBLE_TAP_MS, DOUBLE_TAP_SLOP } from '../../components/DataTable/useDoubleTapShield';
import { stopGhostClicks } from './ghost-clicks';

let release: () => void = () => undefined;

afterEach(() => {
  release();
  document.body.innerHTML = '';
});

/** A control of the page that counts the clicks that reach it. */
function control(tag = 'button'): { el: HTMLElement; clicks: () => number } {
  const el = document.createElement(tag);
  el.textContent = 'Go';
  document.body.append(el);
  let count = 0;
  el.addEventListener('click', () => (count += 1));
  return { el, clicks: () => count };
}

/** The click of a tap that landed on `el`, at a spot of the screen, `at` ms by when the finger touched. */
function tapOn(el: Element, at: number, spot = { x: 600, y: 400 }, pointerType = 'touch'): boolean {
  const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1, clientX: spot.x, clientY: spot.y });
  Object.defineProperty(click, 'pointerType', { value: pointerType });
  Object.defineProperty(click, 'timeStamp', { value: at });
  return el.dispatchEvent(click);
}

describe('stopGhostClicks', () => {
  it('stops the repeat of a tap that lands, on the same spot, on another control than the first did', () => {
    release = stopGhostClicks(document);
    const add = control();
    const next = control();
    tapOn(add.el, 1000);
    expect(tapOn(next.el, 1150), 'its default is prevented').toBe(false);
    expect(add.clicks()).toBe(1);
    expect(next.clicks(), 'the repeat reached what moved under the finger').toBe(0);
  });

  it('stops the repeat that lands on nothing that takes a tap, such as the backdrop left by a sheet that shrank', () => {
    release = stopGhostClicks(document);
    const add = control();
    const backdrop = control('div');
    tapOn(add.el, 1000);
    tapOn(backdrop.el, 1150);
    expect(backdrop.clicks()).toBe(0);
  });

  it('lets through the repeat that lands on the same control again, wherever inside it: a till tile tapped twice adds twice', () => {
    release = stopGhostClicks(document);
    const tile = control();
    const label = document.createElement('span');
    tile.el.append(label);
    tapOn(label, 1000);
    expect(tapOn(tile.el, 1150)).toBe(true);
    tapOn(label, 1300);
    expect(tile.clicks()).toBe(3);
  });

  it('takes the control a tap lands on inside a shadow root, as Ionic paints its buttons', () => {
    release = stopGhostClicks(document);
    const host = document.createElement('fake-button');
    const native = document.createElement('button');
    const inner = document.createElement('span');
    native.append(inner);
    host.attachShadow({ mode: 'open' }).append(native);
    document.body.append(host);
    let clicks = 0;
    host.addEventListener('click', () => (clicks += 1));
    tapOn(inner, 1000);
    tapOn(native, 1150);
    expect(clicks).toBe(2);
  });

  it('lets through a tap on another control once a double tap has passed, counted from when the finger touched', () => {
    release = stopGhostClicks(document);
    const add = control();
    const next = control();
    tapOn(add.el, 1000);
    expect(tapOn(next.el, 1000 + DOUBLE_TAP_MS)).toBe(true);
    expect(next.clicks()).toBe(1);
  });

  it('takes a row that opens on a tap for a control of its own: the repeat that lands on the next row is stopped', () => {
    release = stopGhostClicks(document);
    const [first, below] = [control('div'), control('div')];
    first.el.tabIndex = 0;
    below.el.tabIndex = 0;
    tapOn(first.el, 1000);
    tapOn(below.el, 1150);
    expect(below.clicks()).toBe(0);
  });

  it('still takes for the same spot a repeat as far from the first as a repeated tap falls', () => {
    release = stopGhostClicks(document);
    const add = control();
    const next = control();
    tapOn(add.el, 1000, { x: 600, y: 400 });
    tapOn(next.el, 1150, { x: 600, y: 400 + DOUBLE_TAP_SLOP });
    expect(next.clicks()).toBe(0);
  });

  it('lets through a tap on another control further from the first than a repeated tap falls', () => {
    release = stopGhostClicks(document);
    const add = control();
    const next = control();
    tapOn(add.el, 1000, { x: 600, y: 400 });
    tapOn(next.el, 1150, { x: 600, y: 400 + DOUBLE_TAP_SLOP + 1 });
    expect(next.clicks()).toBe(1);
  });

  it('keeps the whole double tap on the first tap: a third quick tap on what moved under the finger is stopped too', () => {
    release = stopGhostClicks(document);
    const add = control();
    const next = control();
    tapOn(add.el, 1000);
    tapOn(next.el, 1150);
    tapOn(next.el, 1300);
    expect(next.clicks()).toBe(0);
  });

  it('leaves alone a mouse click: a mouse does not repeat a click by itself', () => {
    release = stopGhostClicks(document);
    const add = control();
    const next = control();
    tapOn(add.el, 1000, undefined, 'mouse');
    tapOn(next.el, 1150, undefined, 'mouse');
    expect(next.clicks()).toBe(1);
  });

  it('stops guarding once released', () => {
    stopGhostClicks(document)();
    const add = control();
    const next = control();
    tapOn(add.el, 1000);
    tapOn(next.el, 1150);
    expect(next.clicks()).toBe(1);
  });
});
