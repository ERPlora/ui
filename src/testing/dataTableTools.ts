// What the test of a page needs from the list tools of its DataTable: the shell's `exportList` and pieces, the list
// query of the table it shows, what the toolbar offers, a download in a format and a file picked in «Import». They
// read the table's own parts, never the page's markup, so a test does not care whether the tools sit in the toolbar or
// fold into «List actions» on a phone.
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import type { Component } from 'vue';

import DataTable from '../components/DataTable/DataTable.vue';
import DataTableListTools from '../components/DataTable/DataTableListTools.vue';
import {
  type DataTableExportFormat,
  type DataTableExportRequest,
  type DataTableLink,
  type DataTableListQuery,
  type DataTableListTools as ListTools,
  exportRequest,
} from '../components/DataTable/listTools';
import { SHELL_CONFIG_KEY, type ShellConfig } from '../shell/shell-config';

/** `global.provide` of a page's mount: the shell's `exportList` and the pieces it mounts in every list's toolbar. */
export function provideListTools(options: {
  exportList?: (request: DataTableExportRequest) => Promise<void>;
  tools?: readonly Component[];
}): Record<symbol, ShellConfig> {
  const tools = options.tools ?? [];
  return { [SHELL_CONFIG_KEY]: { homePath: '/', chrome: { exportList: options.exportList, tableTools: () => tools } } };
}

const propsOf = (table: VueWrapper): Record<string, unknown> => table.props() as Record<string, unknown>;

function tableOf(wrapper: VueWrapper, testid?: string): VueWrapper | undefined {
  const tables = wrapper.findAllComponents(DataTable) as VueWrapper[];
  return testid === undefined ? tables[0] : tables.find((table) => propsOf(table).testid === testid);
}

function toolsOf(wrapper: VueWrapper, testid?: string): { props: ListTools; element: Element } | undefined {
  const tools = tableOf(wrapper, testid)?.findComponent(DataTableListTools);
  return tools?.exists() ? { props: tools.props() as unknown as ListTools, element: tools.element } : undefined;
}

/** The list query of the table the page links its DataTable to (the first one, or the one with that `testid`), as it
 *  is now; none without one. */
export function listQueryOf(wrapper: VueWrapper, testid?: string): DataTableListQuery | undefined {
  const table = tableOf(wrapper, testid);
  return table ? (propsOf(table).table as DataTableLink | undefined)?.listQuery.value : undefined;
}

const pieceName = (piece: Component): string => (piece as { name?: string; __name?: string }).name ?? (piece as { __name?: string }).__name ?? 'piece';

/** What the toolbar offers on the list: `download`, `import`, then each of the project's pieces by its name. */
export function offeredListTools(wrapper: VueWrapper, testid?: string): string[] {
  const tools = toolsOf(wrapper, testid)?.props;
  if (!tools) return [];
  const download = tools.listQuery && tools.exportList ? ['download'] : [];
  return [...download, ...(tools.importable ? ['import'] : []), ...tools.pieces.map(pieceName)];
}

/** «Download» in a format: the shell's `exportList` receives the request the table makes, which is given back. */
export async function downloadList(wrapper: VueWrapper, format: DataTableExportFormat, testid?: string): Promise<DataTableExportRequest> {
  const tools = toolsOf(wrapper, testid)?.props;
  if (!tools?.listQuery || !tools.exportList) throw new Error('the table offers no «Download»');
  const request = exportRequest(tools.listQuery, format, tools);
  await tools.exportList(request);
  await flushPromises();
  return request;
}

/** Picks `file` in «Import», as the file picker hands it: the page receives the table's `import`. */
export async function importFile(wrapper: VueWrapper, file: File, testid?: string): Promise<void> {
  const tools = toolsOf(wrapper, testid);
  const input = tools?.element.querySelector('input[type="file"]');
  if (!tools?.props.importable || !input) throw new Error('the table offers no «Import»');
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new Event('change'));
  await flushPromises();
}
