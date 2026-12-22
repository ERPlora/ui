import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openSelectListsWhereTheyFit } from './select-list-room';

const SCREEN_HEIGHT = 720;

/** A field of a form on the screen, measured from the screen's top in screen pixels. */
function field(top: number, bottom: number, zoom?: number): HTMLElement {
  const el = document.body.appendChild(document.createElement('ion-select'));
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, top, 400, bottom - top));
  if (zoom !== undefined) Object.defineProperty(el, 'currentCSSZoom', { value: zoom, configurable: true });
  return el;
}

/** The popover Ionic opens for an `ion-select`, anchored to the click it was opened with. */
function selectPopover(event: unknown, className = 'select-popover'): HTMLElement {
  const popover = document.body.appendChild(document.createElement('ion-popover'));
  popover.className = className;
  Object.assign(popover, { event });
  return popover;
}

/** Ionic about to present `popover`: it measures the list right after this event, to place it. */
const aboutToPresent = (popover: Element) =>
  popover.dispatchEvent(new CustomEvent('ionPopoverWillPresent', { bubbles: true, composed: true }));

const highestHeight = (popover: HTMLElement) => popover.style.getPropertyValue('--max-height');

let release: () => void = () => undefined;
beforeEach(() => {
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(SCREEN_HEIGHT);
  release = openSelectListsWhereTheyFit(document);
});
afterEach(() => {
  release();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('openSelectListsWhereTheyFit', () => {
  it('gives the list of a field low on the screen the room above it, so it opens upwards whole and never in a strip', () => {
    const products = field(600, 656);
    const popover = selectPopover({ target: products, detail: { ionShadowTarget: products } });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('568px');
  });

  it('gives the list of a field high on the screen the room under it', () => {
    const name = field(100, 156);
    const popover = selectPopover({ target: name, detail: { ionShadowTarget: name } });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('532px');
  });

  it('measures from the field Ionic names, not from where the click landed (the host of a module, high on the page)', () => {
    const moduleHost = field(0, 700);
    const products = field(600, 656);
    const popover = selectPopover({ target: moduleHost, detail: { ionShadowTarget: products } });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('568px');
  });

  it('measures from the field the click was opened on when Ionic names no other', () => {
    const products = field(600, 656);
    const popover = selectPopover({ target: products });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('568px');
  });

  it('writes the room in the page pixels of the interface size, as Ionic places the list', () => {
    const products = field(600, 667, 1.2);
    const popover = selectPopover({ target: products, detail: { ionShadowTarget: products } });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('468px');
  });

  it('writes the room under a field in the page pixels of the interface size too', () => {
    const name = field(100, 167, 1.2);
    const popover = selectPopover({ target: name, detail: { ionShadowTarget: name } });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('428px');
  });

  it('leaves a popover that is not the list of a select as it is', () => {
    const anchor = field(600, 656);
    const menu = selectPopover({ target: anchor }, 'data-table__row-menu');

    aboutToPresent(menu);

    expect(highestHeight(menu)).toBe('');
  });

  it('leaves a list opened without a field to measure as Ionic opens it', () => {
    const popover = selectPopover(undefined);

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('');
  });

  it('stops once released', () => {
    release();
    const products = field(600, 656);
    const popover = selectPopover({ target: products, detail: { ionShadowTarget: products } });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('');
  });
});
