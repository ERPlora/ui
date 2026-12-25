import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openPopoversWhereTheyFit } from './popover-room';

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

/** The «⋮» of a row or of a bar, measured from the screen's top in screen pixels. */
function button(top: number, bottom: number, zoom?: number): HTMLElement {
  const el = field(top, bottom, zoom);
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(320, top, 44, bottom - top));
  return el;
}

/** A menu a page opens with `ion-popover`, anchored to the tap that opened it (`side` and the rest, its own props). */
function menu(event: unknown, props: Record<string, unknown> = {}): HTMLElement {
  const popover = selectPopover(event, 'data-table__row-menu');
  Object.assign(popover, props);
  return popover;
}

/** `popover` on a desktop, where Ionic draws a line around its list (`popover-desktop`), past the list's own height. */
function onADesktop(popover: HTMLElement, line = '1px'): HTMLElement {
  const content = popover.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  content.className = 'popover-content';
  content.style.border = `${line} solid`;
  return popover;
}

/** Ionic about to present `popover`: it measures the list right after this event, to place it. */
const aboutToPresent = (popover: Element) =>
  popover.dispatchEvent(new CustomEvent('ionPopoverWillPresent', { bubbles: true, composed: true }));

const highestHeight = (popover: HTMLElement) => popover.style.getPropertyValue('--max-height');

let release: () => void = () => undefined;
beforeEach(() => {
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(SCREEN_HEIGHT);
  release = openPopoversWhereTheyFit(document);
});
afterEach(() => {
  release();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('openPopoversWhereTheyFit', () => {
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

  it('gives a menu low on the screen the room over its button, past the margin and the arrow Ionic keeps there', () => {
    const more = button(600, 644);
    const popover = menu({ target: more });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('560px');
  });

  it('gives a menu high on the screen the room under its button, as far down as Ionic takes it (its arrow and padding)', () => {
    const more = button(100, 144);
    const popover = menu({ target: more });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('561px');
  });

  it('leaves room on a desktop for the line Ionic draws around a menu, so a menu low on the screen still opens over its button', () => {
    const popover = onADesktop(menu({ target: button(600, 644) }));

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('558px');
  });

  it('leaves room for the line around a list on a desktop too, even when it is thinner than a pixel', () => {
    const products = field(600, 656);
    const popover = onADesktop(selectPopover({ target: products, detail: { ionShadowTarget: products } }), '0.5px');

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('567px');
  });

  it('writes the room of a menu in the page pixels of the interface size', () => {
    const more = button(600, 660, 1.2);
    const popover = menu({ target: more });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('460px');
  });

  it('measures a menu each time it opens: the same menu opened on a low row and then on a high one', () => {
    const popover = menu({ target: button(600, 644) });
    aboutToPresent(popover);

    Object.assign(popover, { event: { target: button(100, 144) } });
    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('561px');
  });

  it('leaves a popover that sets its own height as it is (the list of a Combo)', () => {
    const popover = menu({ target: button(600, 644) });
    popover.style.setProperty('--max-height', '300px');

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('300px');
  });

  it('leaves a popover that opens to another side of its button as Ionic opens it (the install QR, over its link)', () => {
    const popover = menu({ target: button(600, 644) }, { side: 'top' });

    aboutToPresent(popover);

    expect(highestHeight(popover)).toBe('');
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
