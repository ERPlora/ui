// A tap on an `ion-button` that was just turned off reached its handler: Ionic paints it disabled, and stops the
// pointer, only on its next render. Two quick taps on a button that creates something made two of it. And a tablet busy
// with the first tap's action attends the second one late, once the button is on again: «Test» of a printer printed two
// test pages, and «Remove price» removed the price and then said it no longer existed.
import { afterEach, describe, expect, it } from 'vitest';

import { DOUBLE_TAP_MS } from '../../components/DataTable/useDoubleTapShield';
import { stopClicksOnDisabledButtons } from './ionic-disabled-click';

let release: () => void = () => undefined;

afterEach(() => {
  release();
  document.body.innerHTML = '';
});

type Host = HTMLElement & { disabled?: boolean };

/** An `ion-button` with a label inside and a handler that counts its taps, as Vue binds `@click` on it. With `startsAction`,
 *  a tap turns it off as `:disabled="pending"` does: on Vue's next flush, a microtask later. */
function button({ startsAction = false } = {}): { host: Host; label: HTMLElement; taps: () => number } {
  const host = document.createElement('ion-button') as Host;
  const label = document.createElement('span');
  label.textContent = 'Use this one';
  host.append(label);
  document.body.append(host);
  let count = 0;
  host.addEventListener('click', () => {
    count += 1;
    if (startsAction) queueMicrotask(() => (host.disabled = true));
  });
  return { host, label, taps: () => count };
}

/** A tap on `el`; `at` is when the finger touched (`timeStamp`), which a busy page may attend later. */
function tap(el: Element, at?: number): boolean {
  const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 });
  if (at !== undefined) Object.defineProperty(event, 'timeStamp', { value: at });
  return el.dispatchEvent(event);
}

/** The first tap's action runs and ends: the button is off, then on again. */
async function actionDone(host: Host): Promise<void> {
  await Promise.resolve();
  expect(host.disabled).toBe(true);
  host.disabled = false;
}

describe('stopClicksOnDisabledButtons', () => {
  it('a tap on an ion-button turned off does not reach its handler, also on what it holds', () => {
    release = stopClicksOnDisabledButtons(document);
    const { host, label, taps } = button();
    tap(host, 1000);
    expect(taps()).toBe(1);
    host.disabled = true;
    expect(tap(host, 1100)).toBe(false);
    tap(label, 1200);
    expect(taps()).toBe(1);
    host.disabled = false;
    tap(label, 1000 + DOUBLE_TAP_MS);
    expect(taps()).toBe(2);
  });

  it('the repeat of the tap that turned the button off, touched within a double tap, is stopped once it is on again', async () => {
    release = stopClicksOnDisabledButtons(document);
    const { host, label, taps } = button({ startsAction: true });
    tap(host, 1000);
    await actionDone(host);
    expect(tap(label, 1150)).toBe(false);
    tap(host, 1000 + DOUBLE_TAP_MS - 1);
    expect(taps()).toBe(1);
  });

  it('a tap after a double tap has passed starts the action again', async () => {
    release = stopClicksOnDisabledButtons(document);
    const { host, taps } = button({ startsAction: true });
    tap(host, 1000);
    await actionDone(host);
    expect(tap(host, 1000 + DOUBLE_TAP_MS)).toBe(true);
    expect(taps()).toBe(2);
  });

  it('a quick repeat on a button that stays on, as a stepper or a till tile, reaches it every time', async () => {
    release = stopClicksOnDisabledButtons(document);
    const { host, taps } = button();
    tap(host, 1000);
    await Promise.resolve();
    tap(host, 1150);
    tap(host, 1300);
    expect(taps()).toBe(3);
  });

  it('a quick repeat on the action of a list row is stopped, also when the action leaves it on', async () => {
    release = stopClicksOnDisabledButtons(document);
    const row = document.createElement('div');
    row.className = 'data-table__actions';
    document.body.append(row);
    const { host, label, taps } = button();
    row.append(host);
    tap(host, 1000);
    await Promise.resolve();
    expect(tap(label, 1150)).toBe(false);
    tap(host, 1000 + DOUBLE_TAP_MS);
    expect(taps()).toBe(2);
  });

  it('a tap on the same row action after a click elsewhere is a tap of its own, and its «⋮» always opens', async () => {
    release = stopClicksOnDisabledButtons(document);
    const row = document.createElement('div');
    row.className = 'data-table__actions';
    document.body.append(row);
    const edit = button();
    const more = button();
    // Ionic moves a button's `aria-*` to the native button it paints inside its shadow root.
    const native = document.createElement('button');
    native.setAttribute('aria-haspopup', 'menu');
    more.host.attachShadow({ mode: 'open' }).append(native);
    row.append(edit.host, more.host);
    const dialog = document.createElement('div');
    document.body.append(dialog);
    tap(edit.host, 1000);
    tap(dialog, 1100);
    tap(edit.host, 1200);
    expect(edit.taps()).toBe(2);
    tap(more.host, 1300);
    tap(more.host, 1350);
    expect(more.taps()).toBe(2);
  });

  it('the repeat on a «Save» that submits its form is stopped: the click Ionic makes on its hidden button is no tap', async () => {
    release = stopClicksOnDisabledButtons(document);
    const form = document.createElement('form');
    form.addEventListener('submit', (event) => event.preventDefault());
    const { host, taps } = button({ startsAction: true });
    const hidden = document.createElement('button');
    form.append(host, hidden);
    document.body.append(form);
    // An `ion-button type="submit"` submits by clicking a hidden button it adds to the form.
    host.addEventListener('click', () => hidden.click());
    tap(host, 1000);
    await actionDone(host);
    expect(tap(host, 1150)).toBe(false);
    expect(taps()).toBe(1);
  });

  it('a quick tap on another button reaches it', async () => {
    release = stopClicksOnDisabledButtons(document);
    const first = button({ startsAction: true });
    const second = button({ startsAction: true });
    tap(first.host, 1000);
    await actionDone(first.host);
    expect(tap(second.label, 1150)).toBe(true);
    expect(second.taps()).toBe(1);
  });

  it('leaves alone a tap outside an ion-button', () => {
    release = stopClicksOnDisabledButtons(document);
    const other = document.createElement('button');
    document.body.append(other);
    let count = 0;
    other.addEventListener('click', () => (count += 1));
    expect(tap(other)).toBe(true);
    expect(count).toBe(1);
  });

  it('stops guarding once released', async () => {
    stopClicksOnDisabledButtons(document)();
    const { host, taps } = button({ startsAction: true });
    tap(host, 1000);
    await Promise.resolve();
    tap(host, 1100);
    host.disabled = false;
    tap(host, 1150);
    expect(taps()).toBe(3);
  });
});
