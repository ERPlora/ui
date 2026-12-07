import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';

import { useExpandedRows } from './useExpandedRows';

function setup(given: () => string | null | undefined = () => undefined) {
  const tell = vi.fn();
  const rows = effectScope().run(() => useExpandedRows({ given, tell }))!;
  return { ...rows, tell };
}

describe('useExpandedRows: the row open under itself', () => {
  it('starts with no row open', () => {
    const { expanded, isOpen } = setup();
    expect(expanded.value).toBeNull();
    expect(isOpen('1')).toBe(false);
  });

  it('opens a row and closes it again, telling the parent each time', () => {
    const { isOpen, toggle, tell } = setup();
    toggle('1');
    expect(isOpen('1')).toBe(true);
    expect(tell).toHaveBeenLastCalledWith('1');
    toggle('1');
    expect(isOpen('1')).toBe(false);
    expect(tell).toHaveBeenLastCalledWith(null);
  });

  it('keeps one row open at a time', () => {
    const { isOpen, toggle } = setup();
    toggle('1');
    toggle('2');
    expect(isOpen('1')).toBe(false);
    expect(isOpen('2')).toBe(true);
  });

  it('follows the row the parent opens or closes', async () => {
    const given = ref<string | null | undefined>('3');
    const { isOpen } = setup(() => given.value);
    expect(isOpen('3')).toBe(true);
    given.value = null;
    await nextTick();
    expect(isOpen('3')).toBe(false);
  });
});
