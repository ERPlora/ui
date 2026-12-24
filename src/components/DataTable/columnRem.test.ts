import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { columnRemPx } from './columnRem';
import { box, COLUMNS, fitOf, layOut, mounted, resize } from './__tests__/column-fit-host';
import type { DataTableColumn } from './types';

/** Safari on an iPhone at its default text size: WebKit on iOS supports `-webkit-touch-callout`, so Ionic gives the
 *  page the system's body text (`--ion-dynamic-font`), 17px. */
function onAnIphone(rootPx = 17): void {
  vi.stubGlobal('CSS', { supports: (property: string) => property === '-webkit-touch-callout' });
  document.documentElement.style.setProperty('--ion-dynamic-font', '-apple-system-body');
  document.documentElement.style.fontSize = `${rootPx}px`;
}

/** Chrome, on an Android phone or a desk: no `-webkit-touch-callout`, so Ionic leaves the browser's 16px. */
function onChrome(rootPx = 16): void {
  vi.stubGlobal('CSS', { supports: () => false });
  document.documentElement.style.setProperty('--ion-dynamic-font', '-apple-system-body');
  document.documentElement.style.fontSize = `${rootPx}px`;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty('--ion-dynamic-font');
  document.documentElement.style.fontSize = '';
});

describe('columnRemPx: what a rem is worth when a table decides its columns', () => {
  it('is the root font size in Chrome, so a larger text size the person picks is worth more', () => {
    onChrome();
    expect(columnRemPx()).toBe(16);
    onChrome(20);
    expect(columnRemPx()).toBe(20);
  });

  it('on an iPhone at its default text size is worth the 16px of Chrome, not the 17px Ionic gives the page there', () => {
    onAnIphone();
    expect(columnRemPx()).toBe(16);
  });

  it('on an iPhone with a larger text size is worth more, by as much as the person enlarged it', () => {
    onAnIphone(20);
    expect(columnRemPx()).toBeCloseTo((20 * 16) / 17, 6);
  });

  it('on a page that does not take the system’s body text is the root font size, even on an iPhone', () => {
    onAnIphone(16);
    document.documentElement.style.removeProperty('--ion-dynamic-font');
    expect(columnRemPx()).toBe(16);
  });
});

// The lists of the Hub on a phone: a name, then a status, a level or an amount that fit beside it just at 16px.
const PHONE_LISTS: DataTableColumn<object>[][] = [
  COLUMNS,
  [{ key: 'at', label: 'Time', minWidth: '10rem' }, { key: 'level', label: 'Level', minWidth: '6.5rem' }, { key: 'event', label: 'Event', minWidth: '14rem' }],
  [
    { key: 'name', label: 'User', minWidth: '9rem' },
    { key: 'role', label: 'Role', priority: 2, minWidth: '8rem' },
    { key: 'access', label: 'Access', priority: 3, minWidth: '12rem' },
    { key: 'status', label: 'Status', priority: 1, minWidth: '8.5rem' },
  ],
  [{ key: 'name', label: 'Name' }, { key: 'amount', label: 'Amount', cellType: 'amount', align: 'right', priority: 1 }, { key: 'date', label: 'Date', cellType: 'date', priority: 2 }],
];

describe('a list on an iPhone keeps the columns it keeps in Chrome at the same width', () => {
  beforeEach(() => {
    box.width = 0;
    layOut();
  });

  it.each(PHONE_LISTS.map((columns) => [columns.map((column) => column.key).join(', '), columns] as const))(
    '%s, at every width from 240 to 1440px',
    async (_, columns) => {
      const fits = async (platform: () => void): Promise<string[]> => {
        vi.restoreAllMocks();
        layOut();
        platform();
        box.width = 240;
        const wrapper = await mounted({ columns, fixed: 0 });
        const shown: string[] = [];
        for (let width = 240; width <= 1440; width += 4) {
          await resize(width);
          shown.push(`${width}: ${fitOf(wrapper).shown.join(' ')}`);
        }
        wrapper.unmount();
        return shown;
      };
      const chrome = await fits(() => onChrome());
      expect(await fits(() => onAnIphone())).toEqual(chrome);
    },
  );
});
