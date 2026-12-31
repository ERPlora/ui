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

/** «Close session», which its first tap turns into «Close anyway» to ask for a second. */
function closeThatAsksAgain(): { el: HTMLElement; clicks: () => number } {
  const close = control();
  close.el.textContent = 'Close session';
  close.el.addEventListener('click', () => (close.el.textContent = 'Close anyway'));
  return close;
}

const SPOT = { x: 600, y: 400 };

/** The click of a tap that landed on `el`, at a spot of the screen, `at` ms by when the finger touched; `detail` is the
 *  browser's count of the clicks in a quick series, 2 for the second one of a double click. */
function tapOn(el: Element, at: number, spot = SPOT, pointerType = 'touch', detail = 1): boolean {
  const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail, clientX: spot.x, clientY: spot.y });
  Object.defineProperty(click, 'pointerType', { value: pointerType });
  Object.defineProperty(click, 'timeStamp', { value: at });
  return el.dispatchEvent(click);
}

/** A click of a mouse (or a pen) on `el` at `at` ms that the browser counts as the `count`-th of a quick series. */
const clickOn = (el: Element, at: number, count: number, pointerType = 'mouse'): boolean => tapOn(el, at, SPOT, pointerType, count);

/** With the guard on, a tap on a control at 1000 ms and then one on another control: the clicks that reached it. */
function ontoAnother(at: number, spot = SPOT, pointerType = 'touch'): number {
  release = stopGhostClicks(document);
  const [add, next] = [control(), control()];
  tapOn(add.el, 1000, SPOT, pointerType);
  tapOn(next.el, at, spot, pointerType);
  return next.clicks();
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

  it('stops the repeat on the same control once the first tap changed what it says: a close that asks for a second tap', () => {
    release = stopGhostClicks(document);
    const close = closeThatAsksAgain();
    tapOn(close.el, 1000);
    expect(tapOn(close.el, 1150), 'its default is prevented').toBe(false);
    expect(close.clicks(), 'the repeat confirmed what nobody had read yet').toBe(1);
  });

  it('stops the repeat on the same control once the first tap changed its name: a bin that arms says so in its label', () => {
    release = stopGhostClicks(document);
    const bin = control();
    bin.el.textContent = '';
    bin.el.setAttribute('aria-label', 'Delete check');
    bin.el.addEventListener('click', () => bin.el.setAttribute('aria-label', 'Tap again to delete'));
    tapOn(bin.el, 1000);
    tapOn(bin.el, 1150);
    expect(bin.clicks()).toBe(1);
  });

  it('stops the repeat on a bin whose title alone says it armed: Ionic moves a button’s label inside and leaves its title', () => {
    release = stopGhostClicks(document);
    const bin = control();
    bin.el.textContent = '';
    bin.el.title = 'Delete check';
    bin.el.addEventListener('click', () => (bin.el.title = 'Tap again to delete'));
    tapOn(bin.el, 1000);
    tapOn(bin.el, 1150);
    expect(bin.clicks()).toBe(1);
  });

  it('reads what a button painted in a shadow root says on the element the page wrote, as Ionic paints its buttons', () => {
    release = stopGhostClicks(document);
    const host = document.createElement('fake-button');
    host.textContent = 'Close session';
    const native = document.createElement('button');
    native.append(document.createElement('slot'));
    host.attachShadow({ mode: 'open' }).append(native);
    document.body.append(host);
    let clicks = 0;
    host.addEventListener('click', () => {
      clicks += 1;
      host.textContent = 'Close anyway';
    });
    tapOn(native, 1000);
    tapOn(native, 1150);
    expect(clicks).toBe(1);
  });

  it('lets through the repeat on a control that still says the same: a stepper whose «+» changes only the figure beside it', () => {
    release = stopGhostClicks(document);
    const plus = control();
    plus.el.textContent = '+';
    plus.el.setAttribute('aria-label', 'One more');
    const figure = document.createElement('input');
    figure.value = '1';
    document.body.append(figure);
    plus.el.addEventListener('click', () => {
      figure.value = String(Number(figure.value) + 1);
      plus.el.classList.toggle('saving');
    });
    tapOn(plus.el, 1000);
    expect(tapOn(plus.el, 1150)).toBe(true);
    expect(figure.value).toBe('3');
  });

  /** An option that repeats, «Cheese», that counts each tap on its own face: «Cheese × 1», «Cheese × 2». */
  function countingOption(within: HTMLElement = document.body): { el: HTMLElement; clicks: () => number } {
    const option = control();
    within.append(option.el);
    option.el.textContent = 'Cheese';
    option.el.addEventListener('click', () => (option.el.textContent = `Cheese × ${option.clicks()}`));
    return option;
  }

  it('lets through the repeat on a control that counts its taps on its own face and says so with data-counts-taps', () => {
    release = stopGhostClicks(document);
    const cheese = countingOption();
    cheese.el.dataset.countsTaps = '';
    tapOn(cheese.el, 1000);
    expect(tapOn(cheese.el, 1150)).toBe(true);
    expect(cheese.el.textContent).toBe('Cheese × 2');
  });

  it('takes data-counts-taps on what holds the control too, as a list whose every option counts its taps', () => {
    release = stopGhostClicks(document);
    const list = document.createElement('div');
    list.dataset.countsTaps = '';
    document.body.append(list);
    const cheese = countingOption(list);
    tapOn(cheese.el, 1000);
    tapOn(cheese.el, 1150);
    expect(cheese.clicks()).toBe(2);
  });

  it('still stops the repeat that lands on another option of a list that counts its taps, as when the list moves', () => {
    release = stopGhostClicks(document);
    const list = document.createElement('div');
    list.dataset.countsTaps = '';
    document.body.append(list);
    const [cheese, bacon] = [countingOption(list), countingOption(list)];
    tapOn(cheese.el, 1000);
    tapOn(bacon.el, 1150);
    expect(bacon.clicks()).toBe(0);
  });

  it('lets through the tap on a control that changed once a double tap has passed: whoever reads «Close anyway» taps it', () => {
    release = stopGhostClicks(document);
    const close = closeThatAsksAgain();
    tapOn(close.el, 1000);
    expect(tapOn(close.el, 1000 + DOUBLE_TAP_MS)).toBe(true);
    expect(close.clicks()).toBe(2);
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
    expect(ontoAnother(1000 + DOUBLE_TAP_MS)).toBe(1);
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
    expect(ontoAnother(1150, { x: SPOT.x, y: SPOT.y + DOUBLE_TAP_SLOP })).toBe(0);
  });

  it('lets through a tap on another control further from the first than a repeated tap falls', () => {
    expect(ontoAnother(1150, { x: SPOT.x, y: SPOT.y + DOUBLE_TAP_SLOP + 1 })).toBe(1);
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

  it('lets through the click a label hands on to its field: the same tap, at the same instant, ticks the checkbox', () => {
    release = stopGhostClicks(document);
    // The test hands the click on itself, as the browser does with a touch: the label here is tied to no field.
    const label = control('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    document.body.append(box);
    tapOn(label.el, 1000);
    expect(tapOn(box, 1000), 'the browser sends it on with the tap that made it').toBe(true);
    expect(box.checked).toBe(true);
    // The tap repeated on the label is the same control again, and so is the click it hands on.
    tapOn(label.el, 1150);
    expect(tapOn(box, 1150)).toBe(true);
    expect(label.clicks()).toBe(2);
    expect(box.checked).toBe(false);
  });

  it('leaves alone a mouse click the browser does not count as a double click: a mouse does not repeat a click by itself', () => {
    expect(ontoAnother(1150, SPOT, 'mouse')).toBe(1);
  });

  it.each(['mouse', 'pen'])('stops the second click of a double click (%s) on a control the first changed: a bin that arms', (pointerType) => {
    release = stopGhostClicks(document);
    const close = closeThatAsksAgain();
    clickOn(close.el, 1000, 1, pointerType);
    expect(clickOn(close.el, 1150, 2, pointerType), 'its default is prevented').toBe(false);
    expect(close.clicks(), 'the double click confirmed what nobody had read yet').toBe(1);
  });

  it('stops the second click of a mouse double click that lands on another control, as the next row moved up', () => {
    release = stopGhostClicks(document);
    const [add, next] = [control(), control()];
    clickOn(add.el, 1000, 1);
    clickOn(next.el, 1150, 2);
    expect(next.clicks()).toBe(0);
  });

  it('stops the third click of a mouse triple click too: the whole series is the first click', () => {
    release = stopGhostClicks(document);
    const close = closeThatAsksAgain();
    clickOn(close.el, 1000, 1);
    clickOn(close.el, 1150, 2);
    clickOn(close.el, 1300, 3);
    expect(close.clicks()).toBe(1);
  });

  it('lets through a mouse click of its own after a double click: the browser counts it 1, however soon it comes', () => {
    release = stopGhostClicks(document);
    const close = closeThatAsksAgain();
    clickOn(close.el, 1000, 1);
    clickOn(close.el, 1150, 2);
    expect(clickOn(close.el, 1300, 1)).toBe(true);
    expect(close.clicks()).toBe(2);
  });

  it('lets through both clicks of a mouse double click on a control that still says the same: a stepper counts two', () => {
    release = stopGhostClicks(document);
    const plus = control();
    plus.el.textContent = '+';
    clickOn(plus.el, 1000, 1);
    expect(clickOn(plus.el, 1150, 2)).toBe(true);
    expect(plus.clicks()).toBe(2);
  });

  it('never stops the click of a key: Enter on a button gives a click the browser counts 0', () => {
    release = stopGhostClicks(document);
    const close = closeThatAsksAgain();
    clickOn(close.el, 1000, 0, '');
    clickOn(close.el, 1150, 0, '');
    expect(close.clicks()).toBe(2);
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
