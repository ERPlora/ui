import { useControlled } from './useControlled';

/** The row open under itself, by key: one at a time (`v-model:expanded`; `undefined` = the table keeps its own). */
export function useExpandedRows(source: { given: () => string | null | undefined; tell: (key: string | null) => void }) {
  const { value: expanded, set } = useControlled<string | null>(source.given, null, source.tell);

  const isOpen = (key: string): boolean => expanded.value === key;
  function toggle(key: string): void {
    set(isOpen(key) ? null : key);
  }

  return { expanded, isOpen, toggle, set };
}
