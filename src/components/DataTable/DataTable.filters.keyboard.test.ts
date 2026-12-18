// The filters panel of a table with the on-screen keyboard open: the field with the cursor, and the options found under
// it, stay in view over the panel's footer. `useFieldInView.test.ts` pins how; this pins that the table's panel does it.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { base, control } from './__tests__/filter-table';
import { byTestId, clearPage, click, mountTable, viewport } from './__tests__/harness';

afterEach(() => {
  vi.restoreAllMocks();
  clearPage();
});

/** The native box of an Ionic input: Ionic renders it inside the host, in the page's own tree. */
function nativeBox(host: HTMLElement): HTMLInputElement {
  const box = document.createElement('input');
  host.append(box);
  return box;
}

/** The table with its filters panel open, the box of «Rate: from» and the keyboard, which says when it opens or closes. */
async function withPanelOpen() {
  viewport(false);
  const keyboard = new EventTarget();
  vi.stubGlobal('visualViewport', keyboard);
  const broughtIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  const t = mountTable(base, { attachTo: document.body });
  await click(byTestId(t, 'rules-filters-toggle')[0]);
  const host = control(t, 'rate_from');
  return { keyboard, broughtIntoView, host, box: nativeBox(host) };
}

describe('DataTable filters panel and the on-screen keyboard', () => {
  it('the keyboard opening over a field of the panel brings the field into view, and then its box', async () => {
    const { keyboard, broughtIntoView, box } = await withPanelOpen();
    box.focus();

    keyboard.dispatchEvent(new Event('resize'));

    expect(broughtIntoView.mock.contexts.at(0)).toBe(box.closest('.data-table__drawer-field'));
    expect(broughtIntoView.mock.contexts.at(-1)).toBe(box);
  });

  it('once the box lets the cursor go, the keyboard closing moves nothing', async () => {
    const { keyboard, broughtIntoView, box } = await withPanelOpen();
    box.focus();
    box.blur();

    keyboard.dispatchEvent(new Event('resize'));

    expect(broughtIntoView).not.toHaveBeenCalled();
  });

  it('Ionic, which listens on its own input, finds the box already marked to be left where it is', async () => {
    const { host, box } = await withPanelOpen();
    const heard: boolean[] = [];
    host.addEventListener('focusin', () => heard.push(box.hasAttribute('data-ionic-skip-scroll-assist')));
    box.focus();
    expect(heard).toEqual([true]);
  });
});
