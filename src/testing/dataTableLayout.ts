// happy-dom lays nothing out. What the test of a page needs to see a DataTable as wide as on a screen: the width of
// the box its rows have (which decides the columns in the table), a `ResizeObserver` that reports when the test says
// that box changed, and, if the test wants, the window the media queries are judged at.
import { flushPromises } from '@vue/test-utils';
import { type MockInstance, vi } from 'vitest';

/**
 * happy-dom's `ResizeObserver` never reports anything. This one reports when the test says the
 * observed boxes changed size (`fire`), as the browser does after a layout: every observer that
 * still watches something gets one entry per target. Install it with `mockResizeObserver()`.
 */
export class ResizeObserverMock {
  static readonly live = new Set<ResizeObserverMock>();
  private readonly targets = new Set<Element>();

  constructor(private readonly callback: ResizeObserverCallback) {
    ResizeObserverMock.live.add(this);
  }

  observe(target: Element): void {
    this.targets.add(target);
  }

  unobserve(target: Element): void {
    this.targets.delete(target);
  }

  disconnect(): void {
    this.targets.clear();
  }

  /** Reports every observed target as resized (no-op when it watches nothing). */
  fire(): void {
    if (!this.targets.size) return;
    const entries = [...this.targets].map((target) => ({ target }) as ResizeObserverEntry);
    this.callback(entries, this as unknown as ResizeObserver);
  }
}

/** Stubs `ResizeObserver`; `fire()` reports a resize of every observed box, in creation order. */
export function mockResizeObserver(): { fire: () => void } {
  ResizeObserverMock.live.clear();
  vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  return { fire: () => [...ResizeObserverMock.live].forEach((observer) => observer.fire()) };
}

/** The element of a DataTable whose width decides which columns fit. */
const BOX_CLASS = 'data-table__scroll';
const WIDTH_TERM = /\((min|max)-width:\s*(\d+(?:\.\d+)?)px\)/g;

let box = 0;
let boxObservers: { fire: () => void } = { fire: () => {} };
let boxWidth: MockInstance | undefined;

/** Does a media query match a window `width` px wide? One of its comma-separated parts must have only width
 *  conditions, all met; a part with any other feature (pointer, hover) does not match. */
function matchesWidth(query: string, width: number): boolean {
  return query.split(',').some((part) => {
    const terms = [...part.matchAll(WIDTH_TERM)];
    const features = part.match(/\(/g)?.length ?? 0;
    return terms.length > 0 && terms.length === features && terms.every(([, side, px]) => (side === 'min' ? width >= Number(px) : width <= Number(px)));
  });
}

function mediaAt(width: number): (query: string) => MediaQueryList {
  return (query) =>
    ({
      media: query,
      matches: matchesWidth(query, width),
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

/**
 * Lays out every DataTable on the page: the box its rows have is `width` px wide (`resize` changes it). With a
 * `window`, the media queries are judged at a window that wide, so `layOutBox(356, 390)` is a table on a phone
 * (a window of 640 px or less). Call it before mounting the page; `clearLayout()` undoes it.
 */
export function layOutBox(width: number, window?: number): void {
  box = width;
  boxObservers = mockResizeObserver();
  boxWidth?.mockRestore();
  boxWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains(BOX_CLASS) ? box : 0;
  });
  if (window !== undefined) vi.stubGlobal('matchMedia', mediaAt(window));
}

/** The box takes `width` px (a side menu opening, a window resize, the filters panel beside it) and the table hears
 *  it and fits itself again. */
export async function resize(width: number): Promise<void> {
  box = width;
  boxObservers.fire();
  await flushPromises();
}

/** Undoes `layOutBox`, and every other global the test stubbed. */
export function clearLayout(): void {
  boxWidth?.mockRestore();
  boxWidth = undefined;
  box = 0;
  boxObservers = { fire: () => {} };
  vi.unstubAllGlobals();
}
