import { describe, expect, it } from 'vitest';

import actionsSource from './DataTableRowActions.vue?raw';
import stateSource from './DataTableState.vue?raw';
import { tableViewSource, toolbarSource } from './__tests__/part-sources';

const styles = (input: string) => input.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '';
const actions = styles(actionsSource);
const state = styles(stateSource);
const toolbar = styles(toolbarSource);

describe('the default focused presentation', () => {
  it('keeps every row action at least 44×44, with the pinned one outlined', () => {
    expect(actions).toContain('min-width: 44px; min-height: 44px');
    expect(actionsSource).toContain(":fill=\"action.pinned ? 'outline' : 'clear'\"");
  });

  it('uses 44px toolbar controls, not desktop-only smaller targets', () => {
    expect(toolbar).toMatch(/\.data-table__add-button \{ min-height: 44px/);
    expect(toolbar).toMatch(/\.data-table__filter-button \{[^}]*width: 44px; height: 44px/);
    expect(toolbar).toMatch(/\.data-table__columns-button \{[^}]*width: 44px; height: 44px/);
    expect(toolbar).toMatch(/\.data-table__page-size-select \{[^}]*min-height: 44px/);
  });

  it('loads with labelled Ionic skeletons and keeps complete empty and error actions', () => {
    expect(state).toContain('ion-skeleton-text');
    expect(stateSource).toContain('role="status"');
    expect(stateSource).toContain('<InlineFeedback');
    expect(stateSource).toContain('<EmptyState');
    expect(stateSource).toContain("emit('retry')");
    expect(stateSource).toContain("emit('reset')");
  });
});

describe('the first column names the row', () => {
  it('takes whatever width the other columns leave: its <col> has no width of its own', () => {
    expect(tableViewSource).toContain(':style="index === 0 ? undefined : { width: cellMinWidth(column, false) }"');
  });
});
