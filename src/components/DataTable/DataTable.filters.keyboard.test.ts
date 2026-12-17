// On a phone or a tablet, Ionic keeps room for the on-screen keyboard under the page while a box has the cursor, and
// gives that room back only when the box lets the cursor go. Closing the keyboard with Android's own button leaves the
// cursor in the box, so the room stayed and the panel's footer, stuck to the bottom of the screen, stayed up over the
// boxes where the keyboard had been.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { base, control } from './__tests__/filter-table';
import { byTestId, click, mountTable, viewport } from './__tests__/harness';

/** What Ionic sends on the window once the on-screen keyboard has closed. */
const KEYBOARD_CLOSED = 'ionKeyboardDidHide';

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** The native box of an Ionic input: Ionic renders it inside the host, in the page's own tree. */
function nativeBox(host: HTMLElement): HTMLInputElement {
  const box = document.createElement('input');
  host.append(box);
  return box;
}

function keyboardCloses(): void {
  window.dispatchEvent(new CustomEvent(KEYBOARD_CLOSED));
}

async function withPanelOpen(): Promise<ReturnType<typeof mountTable>> {
  const t = mountTable(base, { attachTo: document.body });
  await click(byTestId(t, 'rules-filters-toggle')[0]);
  expect(byTestId(t, 'rules-filters-panel')).toHaveLength(1);
  return t;
}

describe('DataTable filters panel and the on-screen keyboard', () => {
  it('a box of the panel that keeps the cursor when the keyboard closes lets it go', async () => {
    const t = await withPanelOpen();
    const box = nativeBox(control(t, 'rate_from'));
    box.focus();
    expect(document.activeElement).toBe(box);

    keyboardCloses();

    expect(document.activeElement).not.toBe(box);
  });

  it.each([
    ['in the table, beside the panel (its search box)', (t: ReturnType<typeof mountTable>) => t.element.querySelector('.data-table__bar') as HTMLElement],
    ['elsewhere on the page', () => document.body],
  ])('a box %s keeps the cursor when the keyboard closes', async (_where, hostOf) => {
    const t = await withPanelOpen();
    const outside = nativeBox(hostOf(t));
    outside.focus();

    keyboardCloses();

    expect(document.activeElement).toBe(outside);
  });

  it('with the panel closed again, the keyboard closing leaves the cursor where it is', async () => {
    const t = await withPanelOpen();
    await click(byTestId(t, 'rules-filters-close')[0]);
    expect(byTestId(t, 'rules-filters-panel')).toHaveLength(0);
    const outside = nativeBox(t.element as HTMLElement);
    outside.focus();

    keyboardCloses();

    expect(document.activeElement).toBe(outside);
  });
});
