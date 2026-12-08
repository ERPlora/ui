import { describe, expect, it } from 'vitest';

import * as root from '../../index';
import * as components from '../index';
import DataTable from './DataTable.vue';
import * as entry from './index';
import { syncSearchbarInputName } from './searchbarName';
import { useTableToolMenu } from './tableToolMenu';

/** The names the card view and the old width ladder took with them: a page or a part of the table that wrote one
 *  again would be building on what no longer exists. */
const GONE = [
  'cardTitle',
  'cardTitleColumn',
  'cardIcon',
  'cardBreakpoint',
  'defaultView',
  'viewChange',
  'columnsChange',
  'cardRowActions',
  'DataTableView',
  'DataTableColumnPriority',
  'DataTableFitStep',
  'decideCardsForFit',
  'decideFitLevel',
  'decideRowActionsFit',
];
const SOURCES = import.meta.glob(['./*.ts', './*.vue', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

describe('DataTable entry points', () => {
  it('the folder exports the component and its icon names', () => {
    expect(entry.DataTable).toBe(DataTable);
    expect(entry.DATA_TABLE_ICONS.empty).toBe('file-tray-outline');
  });

  it('is part of `@erplora/ui/components` and of the package root', () => {
    expect((components as Record<string, unknown>).DataTable).toBe(DataTable);
    expect((root as Record<string, unknown>).DataTable).toBe(DataTable);
  });

  // A page with its own ion-searchbar (Files) names its input with the same helper as the table,
  // instead of a copy of it (base/UI-REQUESTS.md «Nombre del buscador»).
  it('shares the helper that names a searchbar input, from `@erplora/ui/components` and the root', () => {
    expect((components as Record<string, unknown>).syncSearchbarInputName).toBe(syncSearchbarInputName);
    expect((root as Record<string, unknown>).syncSearchbarInputName).toBe(syncSearchbarInputName);
  });

  // A project's piece of the toolbar asks whether it is listed in the folded menu, from `@erplora/ui/components`.
  it('shares the menu a piece of the toolbar is listed in, from `@erplora/ui/components` and the root', () => {
    expect((components as Record<string, unknown>).useTableToolMenu).toBe(useTableToolMenu);
    expect((root as Record<string, unknown>).useTableToolMenu).toBe(useTableToolMenu);
  });

  it('exports nothing the card view or the old width ladder took with them', () => {
    expect(GONE.filter((name) => name in entry)).toEqual([]);
  });

  it('no part of the table names them again', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(10);
    const found = Object.entries(SOURCES).flatMap(([file, source]) =>
      GONE.filter((name) => new RegExp(`\\b${name}\\b`).test(source)).map((name) => `${file}: ${name}`),
    );
    expect(found).toEqual([]);
  });
});
