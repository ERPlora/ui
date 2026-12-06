import { computed } from 'vue';

import type { ColumnPlacement } from './columnFit';
import type { DataTableColumn } from './types';
import { useControlled } from './useControlled';

export type DataTableColumnChoice = Record<string, ColumnPlacement>;

export interface ColumnChoiceSource<T> {
  columns: () => readonly DataTableColumn<T>[];
  /** `v-model:columnChoice`; `undefined` = the table keeps its own. */
  given: () => DataTableColumnChoice | undefined;
  tell: (choice: DataTableColumnChoice) => void;
}

/** Where the person put each column in the column chooser, «In the table» or «When the row opens», in the order
 *  they did it. A column without a choice is placed automatically, under the row if it is `hidden`. The first
 *  column names the row and never moves. */
export function useColumnChoice<T>(source: ColumnChoiceSource<T>) {
  const { value: choice, set } = useControlled(source.given, {}, source.tell);
  const movable = computed(() => new Set(source.columns().slice(1).map((column) => column.key)));

  /** What the fit reads: the `hidden` columns nobody placed, then the person's choices, the latest last. */
  const placements = computed<DataTableColumnChoice>(() => {
    const own = Object.entries(choice.value).filter(([key]) => movable.value.has(key));
    const chosen = new Set(own.map(([key]) => key));
    const defaults = source
      .columns()
      .slice(1)
      .filter((column) => column.hidden === true && !chosen.has(column.key))
      .map((column): [string, ColumnPlacement] => [column.key, 'row']);
    return Object.fromEntries([...defaults, ...own]);
  });
  const automatic = computed(() => Object.keys(choice.value).length === 0);

  function place(key: string, placement: ColumnPlacement): void {
    if (!movable.value.has(key)) return;
    const rest = Object.entries(choice.value).filter(([each]) => each !== key);
    set(Object.fromEntries([...rest, [key, placement]]));
  }
  function reset(): void {
    set({});
  }

  return { choice, placements, automatic, place, reset };
}
