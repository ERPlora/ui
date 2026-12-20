import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { stopClicksOnClosingOverlays } from './closing-overlays';

/** An overlay as Ionic paints it: the element the page wrote, with its content in a shadow root's wrapper. */
function overlay(tag = 'ion-modal'): { host: HTMLElement; button: HTMLButtonElement; inner: HTMLElement } {
  const host = document.createElement(tag);
  const wrapper = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  wrapper.className = 'modal-wrapper';
  wrapper.appendChild(document.createElement('slot'));
  const button = host.appendChild(document.createElement('button'));
  document.body.appendChild(host);
  return { host, button, inner: wrapper };
}

/** Ionic's shorthand event of an overlay: `willDismiss`, `didDismiss`, `willPresent`. */
const ionic = (el: Element, name: string) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));

function tap(el: Element): MouseEvent {
  const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 });
  el.dispatchEvent(event);
  return event;
}

let release: () => void = () => undefined;
beforeEach(() => {
  release = stopClicksOnClosingOverlays(document);
});
afterEach(() => {
  release();
  document.body.replaceChildren();
});

describe('stopClicksOnClosingOverlays', () => {
  it('lets a tap reach a dialog that is open', () => {
    const { button } = overlay();
    const onClick = vi.fn();
    button.addEventListener('click', onClick);

    const event = tap(button);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });

  it('stops a tap on a button of a dialog Ionic started closing, before its handler sees it', () => {
    const { host, button } = overlay();
    const onClick = vi.fn();
    button.addEventListener('click', onClick);

    ionic(host, 'willDismiss');
    const event = tap(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('stops a tap on the wrapper inside its shadow root, which still takes taps while the dialog slides away', () => {
    const { host, inner } = overlay();
    const onClick = vi.fn();
    host.addEventListener('click', onClick);

    ionic(host, 'willDismiss');
    tap(inner);

    expect(onClick).not.toHaveBeenCalled();
  });

  it.each(['ion-popover', 'ion-action-sheet', 'ion-alert'])('stops a tap inside a closing %s too', (tag) => {
    const { host, button } = overlay(tag);
    const onClick = vi.fn();
    button.addEventListener('click', onClick);

    ionic(host, 'willDismiss');
    tap(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  it('lets a tap reach the page under it and another dialog that is open', () => {
    const closing = overlay();
    const other = overlay();
    const page = document.body.appendChild(document.createElement('button'));
    const onClick = vi.fn();
    other.button.addEventListener('click', onClick);
    page.addEventListener('click', onClick);

    ionic(closing.host, 'willDismiss');
    tap(other.button);
    tap(page);

    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it.each(['didDismiss', 'willPresent'])('lets taps reach the dialog again after its %s', (name) => {
    const { host, button } = overlay();
    const onClick = vi.fn();
    button.addEventListener('click', onClick);

    ionic(host, 'willDismiss');
    ionic(host, name);
    tap(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('stops guarding once released', () => {
    const { host, button } = overlay();
    const onClick = vi.fn();
    button.addEventListener('click', onClick);

    release();
    ionic(host, 'willDismiss');
    tap(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
