import { afterEach, describe, expect, it, vi } from 'vitest';

import { COUNTRIES, dismissal, field, key, mountCombo, optionLabels, options, popover, PopoverStub, resetAfterTest, settle, typeIn, type El, type Wrapper } from './__tests__/combo';
import type { ComboOption } from './types';

afterEach(resetAfterTest);

// Ionic takes about 300 ms to take a closed list off the screen, and only then says it is gone. Someone adding
// several items in a row types the next one within that time: the list opened by those keys is a new one, and the
// old list going away must not close it nor put the chosen label back over what was typed.
describe('Combo: typing while the last list is still going away', () => {
  /** The list that was closed finishes going away. */
  async function oldListGone(w: Wrapper): Promise<void> {
    w.getComponent(PopoverStub).vm.$emit('didDismiss', dismissal());
    await settle();
  }

  function expectStillSearching(w: Wrapper, typed: string, found: string[]): void {
    expect(popover(w).exists(), 'the new list is open').toBe(true);
    expect((field(w).element as El).value).toBe(typed);
    expect(optionLabels(w)).toEqual(found);
  }

  it('after choosing with Enter', async () => {
    const w = mountCombo();
    await settle();
    await typeIn(w, 'fra');
    await key(w, 'Enter');
    expect(w.emitted('update:modelValue')).toEqual([[COUNTRIES[1]]]);
    expect(popover(w).exists()).toBe(false);
    await typeIn(w, 'port');
    await oldListGone(w);
    expectStillSearching(w, 'port', ['Portugal']);
  });

  it('after choosing with a click', async () => {
    const w = mountCombo();
    await settle();
    await typeIn(w, 'fra');
    await options(w)[0].trigger('click');
    expect(popover(w).exists()).toBe(false);
    await typeIn(w, 'ale');
    await oldListGone(w);
    expectStillSearching(w, 'ale', ['Alemania']);
  });

  it('after closing it with Escape', async () => {
    const w = mountCombo({ modelValue: COUNTRIES[0] });
    await settle();
    await typeIn(w, 'fra');
    await key(w, 'Escape');
    expect((field(w).element as El).value).toBe('España');
    await typeIn(w, 'port');
    await oldListGone(w);
    expectStillSearching(w, 'port', ['Portugal']);
  });

  it('the new list still asks the server for what was typed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const search = vi.fn((query: string) => Promise.resolve(COUNTRIES.filter((c: ComboOption) => c.label.toLowerCase().includes(query))));
    const w = mountCombo({ options: undefined, search });
    await settle();
    await typeIn(w, 'fra');
    vi.advanceTimersByTime(150);
    await settle();
    await key(w, 'Enter');
    await typeIn(w, 'port');
    await oldListGone(w);
    vi.advanceTimersByTime(150);
    await settle();
    expect(search).toHaveBeenLastCalledWith('port');
    expectStillSearching(w, 'port', ['Portugal']);
  });
});
