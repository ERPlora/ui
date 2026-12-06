import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';

import { useControlled } from './useControlled';

function setup<V>(given: () => V | undefined, initial: V) {
  const tell = vi.fn();
  const scope = effectScope();
  const controlled = scope.run(() => useControlled(given, initial, tell))!;
  return { ...controlled, tell, stop: () => scope.stop() };
}

describe('useControlled: a value the table keeps until the parent hands one over', () => {
  it('starts at its own value when the parent gives none, and keeps what the person picks', () => {
    const { value, set, tell } = setup<number | undefined>(() => undefined, 0);
    expect(value.value).toBe(0);
    set(3);
    expect(value.value).toBe(3);
    expect(tell).toHaveBeenCalledWith(3);
  });

  it('starts at the parent’s value and follows it as it changes', async () => {
    const given = ref<number | undefined>(2);
    const { value } = setup(() => given.value, 0);
    expect(value.value).toBe(2);
    given.value = 5;
    await nextTick();
    expect(value.value).toBe(5);
  });

  it('tells the parent what the person picked; the parent’s answer wins', async () => {
    const given = ref<number | undefined>(1);
    const { value, set, tell } = setup(() => given.value, 0);
    set(4);
    expect(tell).toHaveBeenCalledWith(4);
    given.value = 2;
    await nextTick();
    expect(value.value).toBe(2);
  });

  it('keeps the value it has when the parent stops handing one over', async () => {
    const given = ref<string | null | undefined>('row-1');
    const { value } = setup(() => given.value, null);
    given.value = undefined;
    await nextTick();
    expect(value.value).toBe('row-1');
  });

  it('a null from the parent is a value, not the absence of one', async () => {
    const given = ref<string | null | undefined>('row-1');
    const { value } = setup(() => given.value, null);
    given.value = null;
    await nextTick();
    expect(value.value).toBeNull();
  });
});
