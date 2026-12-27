import { effectScope, type EffectScope, shallowRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { onScreenChange, QUIET_MS } from './screen-change';

let scope: EffectScope | undefined;
const changed = vi.fn();
/** The notices on screen, as a stack of the shell has them. */
const notices = shallowRef<readonly string[]>([]);

function listening(): void {
  scope = effectScope();
  scope.run(() => onScreenChange(changed, notices));
}

/** An `ion-content` as Ionic upgrades it: the box that scrolls is its own, in its shadow, out of the document's reach. */
function contentWithBox(): { content: HTMLElement; box: HTMLElement } {
  const box = document.createElement('div');
  const content = Object.assign(document.createElement('ion-content'), { getScrollElement: () => Promise.resolve(box) });
  return { content, box };
}

function page(...inside: Node[]): HTMLElement {
  const el = document.createElement('div');
  el.className = 'ion-page';
  el.append(...inside);
  return el;
}

/** What Ionic says on a page once it has come on view: on the page itself, without bubbling. */
const entered = (el: Element) => el.dispatchEvent(new CustomEvent('ionViewDidEnter', { bubbles: false }));
/** A scroll of `el`, which does not bubble either. */
const scrolled = (el: EventTarget) => el.dispatchEvent(new Event('scroll'));

beforeEach(() => {
  vi.useFakeTimers();
  changed.mockReset();
  notices.value = [];
  document.body.replaceChildren();
});

afterEach(() => {
  scope?.stop();
  scope = undefined;
  vi.useRealTimers();
  document.body.replaceChildren();
});

// A notice that stays (`duration: 0`), placed clear of the controls of Appointments › Recurring, kept its place on
// Sales › Settings and took the tap meant for «Save». What it covers changes with the screen under it.
describe('onScreenChange: the screen under the notices has changed', () => {
  it('another page has come on view', () => {
    const next = page();
    document.body.append(next);
    listening();
    entered(next);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('a dialog has opened over the screen, started to close or closed', () => {
    listening();
    for (const name of ['didPresent', 'willDismiss', 'didDismiss']) document.body.dispatchEvent(new CustomEvent(name, { bubbles: true }));
    expect(changed).toHaveBeenCalledTimes(3);
  });

  it('the screen has stopped scrolling: once, a short while after its last scroll, never while it moves', () => {
    const panel = document.createElement('div');
    document.body.append(page(panel));
    listening();
    scrolled(panel);
    vi.advanceTimersByTime(QUIET_MS - 1);
    scrolled(panel);
    vi.advanceTimersByTime(QUIET_MS - 1);
    expect(changed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  // On Sales › Settings «Guardar» is off until something changes, and a control that is off takes no tap: the notice
  // stood on it, and once a switch had turned it on, took the tap meant for it.
  it('a control on the screen has turned on or off: once, a short while after', async () => {
    const save = document.createElement('ion-button');
    save.setAttribute('disabled', '');
    document.body.append(page(save));
    listening();
    save.removeAttribute('disabled');
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1);
    expect(changed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(changed).toHaveBeenCalledTimes(1);
    save.setAttribute('aria-label', 'Save');
    await vi.advanceTimersByTimeAsync(QUIET_MS);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('a page that scrolls in its ion-content, whose box Ionic keeps out of the document, also one that comes on view later', async () => {
    const first = contentWithBox();
    document.body.append(page(first.content));
    listening();
    await vi.advanceTimersByTimeAsync(0);
    scrolled(first.box);
    vi.advanceTimersByTime(QUIET_MS);
    expect(changed).toHaveBeenCalledTimes(1);

    const second = contentWithBox();
    const next = page(second.content);
    document.body.append(next);
    entered(next);
    await vi.advanceTimersByTimeAsync(0);
    scrolled(second.box);
    vi.advanceTimersByTime(QUIET_MS);
    expect(changed).toHaveBeenCalledTimes(3);
  });

  // Ionic shows the first page of a visit without saying it has come on view (no page leaves, so no transition).
  it('the ion-content of the page on view once a notice comes on it, also the first page of a visit', async () => {
    listening();
    const first = contentWithBox();
    document.body.append(page(first.content));
    notices.value = ['Saved'];
    await vi.advanceTimersByTimeAsync(0);
    scrolled(first.box);
    await vi.advanceTimersByTimeAsync(QUIET_MS);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('the ion-content of a dialog that has opened', async () => {
    listening();
    const sheet = contentWithBox();
    document.body.append(sheet.content);
    document.body.dispatchEvent(new CustomEvent('didPresent', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(0);
    scrolled(sheet.box);
    vi.advanceTimersByTime(QUIET_MS);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('stops listening once it is gone, also to the scroll it was waiting on', async () => {
    const { content, box } = contentWithBox();
    const next = page(content);
    document.body.append(next);
    listening();
    await vi.advanceTimersByTimeAsync(0);
    scrolled(box);
    scope!.stop();
    vi.advanceTimersByTime(QUIET_MS);
    entered(next);
    document.body.dispatchEvent(new CustomEvent('didDismiss', { bubbles: true }));
    scrolled(box);
    scrolled(next);
    next.setAttribute('disabled', '');
    await vi.advanceTimersByTimeAsync(QUIET_MS);
    expect(changed).not.toHaveBeenCalled();
  });
});
