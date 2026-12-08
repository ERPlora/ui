import { type Component, computed } from 'vue';

import { useShellConfig } from '../../shell/shell-config';
import type { DataTableListQuery } from './listTools';

/** What the project lends the toolbar of a table on its list: its `exportList` («Download»), and its pieces, only on a
 *  table with a list query. Call from `setup`. */
export function useListTools(source: { listQuery: () => DataTableListQuery | undefined }) {
  const chrome = useShellConfig().chrome;
  const exportList = chrome?.exportList;
  const download = computed(() => !!source.listQuery() && !!exportList);
  const pieces = computed<readonly Component[]>(() => (source.listQuery() ? (chrome?.tableTools?.() ?? []) : []));
  return { exportList, download, pieces };
}
