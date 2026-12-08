import { afterEach, describe, expect, it } from 'vitest';

import { barLayout, flexLines, TOOL_PX, toolsCrowd } from './toolsFit';

afterEach(() => {
  document.body.replaceChildren();
});

describe('the lines of a wrapping row', () => {
  it('starts a line when the next item does not fit beside the last, gaps included', () => {
    expect(flexLines([100, 100, 100], 316, 8)).toBe(1);
    expect(flexLines([100, 100, 100], 315, 8)).toBe(2);
    expect(flexLines([400, 50], 300, 8)).toBe(2);
    expect(flexLines([], 300, 8)).toBe(0);
  });
});

describe('whether the list tools crowd the toolbar', () => {
  it('only when each its own button takes more lines than the one «List actions» button', () => {
    // A desk: title, search, a page's select, spacer, columns, rows, funnel, the tools, «+».
    const items = [80, 352, 130, 0, 44, 88, 44, null, 44];
    const gap = 8;
    const width = 80 + 352 + 130 + 44 + 88 + 44 + 44 + 44 + 8 * 8;
    expect(toolsCrowd({ width, gap, items }, 3)).toBe(true);
    expect(toolsCrowd({ width: width + 2 * (TOOL_PX + gap), gap, items }, 3)).toBe(false);
  });

  it('never with a single tool: there is nothing to fold it into', () => {
    expect(toolsCrowd({ width: 100, gap: 8, items: [90, null] }, 1)).toBe(false);
  });

  it('not when the row already wraps for the page’s own controls and the tools add no line', () => {
    expect(toolsCrowd({ width: 400, gap: 8, items: [400, 200, null] }, 2)).toBe(false);
  });
});

describe('the toolbar’s row as the browser laid it out', () => {
  function bar(children: string): HTMLElement {
    const el = document.createElement('div');
    el.style.columnGap = '8px';
    el.innerHTML = children;
    document.body.append(el);
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: 600 });
    for (const child of el.children) {
      const width = Number((child as HTMLElement).dataset.width ?? 0);
      Object.defineProperty(child, 'offsetWidth', { configurable: true, value: width });
    }
    return el;
  }

  it('reads each item’s size before it grows or shrinks, in the order they are laid out, skipping what is hidden', () => {
    const el = bar(
      '<span data-width="90"></span>' +
        '<div style="flex-basis: 352px" data-width="300"></div>' +
        '<div style="flex-basis: 100%"></div>' +
        '<span style="display: none" data-width="10"></span>' +
        '<span class="tools" data-width="140"></span>' +
        '<span data-width="44" style="order: -1"></span>',
    );
    expect(barLayout(el, el.querySelector('.tools'))).toEqual({ width: 600, gap: 8, items: [44, 90, 352, 600, null] });
  });

  it('is unknown while the row has no width yet', () => {
    const el = bar('<span></span>');
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: 0 });
    expect(barLayout(el, null)).toBeNull();
  });
});
