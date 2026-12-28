// Safari never lets go of the styles it worked out inside an element whose `style` a script wrote. The rows are painted
// again on every visit to a list, so a button that carried its tone there added to the page's memory each time.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import DataTableRowActions from './DataTableRowActions.vue';
import rowActionsSource from './DataTableRowActions.vue?raw';
import rowMenuSource from './DataTableRowMenu.vue?raw';
import type { DataTableAction } from './types';

const TONES = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'action-tone.css'), 'utf8');
const row = { id: '1' };
type Row = typeof row;

describe('the tone of a row action', () => {
  it('is said on the button, never written in its style', () => {
    const edit: DataTableAction<Row> = { id: 'edit', label: 'Edit', icon: 'ion:create-outline' };
    const remove: DataTableAction<Row> = { ...edit, id: 'remove', color: 'danger' };
    const wrapper = mount(DataTableRowActions, {
      props: { row, rowId: '1', moreLabel: 'More', items: [{ action: edit }, { action: remove }] as never, menu: [edit] as never },
    });
    const buttons = wrapper.findAll('ion-button');
    expect(buttons.map((button) => button.attributes('data-action-tone'))).toEqual(['medium', 'danger', 'medium']);
    // `data-tone` is what a notice carries: a red one is looked for by it.
    expect(wrapper.find('[data-tone]').exists()).toBe(false);
    expect(buttons.map((button) => button.attributes('style'))).toEqual([undefined, undefined, undefined]);
  });

  it.each([
    ['medium', 'var(--ion-color-medium, #636469)'],
    ['primary', 'var(--ion-color-primary, #0091ce)'],
    ['success', 'var(--ion-color-success, #2dd55b)'],
    ['danger', 'var(--ion-color-danger, #c5000f)'],
    // The yellow of the warnings does not read as text nor as an icon: the action takes their text colour.
    ['warning', 'var(--ep-warning-text, #7a4f00)'],
  ])('%s has its colour in the stylesheet', (tone, colour) => {
    expect(TONES).toContain(`[data-action-tone="${tone}"] { --data-table-tone: ${colour}; }`);
  });

  it.each([
    ['the buttons of a row', rowActionsSource],
    ['the «⋮» menu', rowMenuSource],
  ])('%s load the stylesheet of the tones', (_piece, source) => {
    expect(source).toContain('<style scoped src="./action-tone.css"></style>');
  });

  it('reaches a button through the colour Ionic paints it with', () => {
    expect(rowActionsSource).toContain('.data-table__actions ion-button[data-action-tone] { --color: var(--data-table-tone); }');
  });

  // Ionic colours a label inside an item with two classes, in a sheet that loads later: an attribute alone loses.
  it('outweighs the colour Ionic gives the labels of the menu', () => {
    expect(rowMenuSource).toContain('.data-table__row-menu [data-action-tone] { color: var(--data-table-tone); }');
  });
});
