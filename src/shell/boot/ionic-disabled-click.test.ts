// A tap on an `ion-button` that was just turned off reached its handler: Ionic paints it disabled, and stops the
// pointer, only on its next render. Two quick taps on a button that creates something made two of it.
import { afterEach, describe, expect, it } from 'vitest';

import { stopClicksOnDisabledButtons } from './ionic-disabled-click';

let release: () => void = () => undefined;

afterEach(() => {
  release();
  document.body.innerHTML = '';
});

/** An `ion-button` with a label inside and a handler that counts its taps, as Vue binds `@click` on it. */
function button(): { host: HTMLElement & { disabled?: boolean }; label: HTMLElement; taps: () => number } {
  const host = document.createElement('ion-button') as HTMLElement & { disabled?: boolean };
  const label = document.createElement('span');
  label.textContent = 'Use this one';
  host.append(label);
  document.body.append(host);
  let count = 0;
  host.addEventListener('click', () => (count += 1));
  return { host, label, taps: () => count };
}

const tap = (el: Element): boolean => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));

describe('stopClicksOnDisabledButtons', () => {
  it('a tap on an ion-button turned off does not reach its handler, also on what it holds', () => {
    release = stopClicksOnDisabledButtons(document);
    const { host, label, taps } = button();
    tap(host);
    expect(taps()).toBe(1);
    host.disabled = true;
    expect(tap(host)).toBe(false);
    tap(label);
    expect(taps()).toBe(1);
    host.disabled = false;
    tap(label);
    expect(taps()).toBe(2);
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

  it('stops guarding once released', () => {
    stopClicksOnDisabledButtons(document)();
    const { host, taps } = button();
    host.disabled = true;
    tap(host);
    expect(taps()).toBe(1);
  });
});
