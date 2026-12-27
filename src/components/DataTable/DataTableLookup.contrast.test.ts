// The lookup of the filters panel («Payment», «Role», «Category»): its search box has no border, and the option the
// arrows reach is marked only by its fill. Both must stand out from the panel they sit on, in light and dark, with the
// shell's theme and every optional palette, read from the real stylesheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { colour, componentCss, contrast, declaration, FILL_SEPARATION, painted, themes, vars } from '../__tests__/themeContrast';

const HERE = dirname(fileURLToPath(import.meta.url));
const lookup = componentCss(join(HERE, 'DataTableLookup.vue'));
const TABLE = vars(componentCss(join(HERE, 'DataTable.vue')), '.data-table');
const panel = componentCss(join(HERE, 'DataTableFilterPanel.vue'));

const FILLS = {
  'search box': declaration(lookup, '.data-table-lookup__search', 'background'),
  'option the arrows reach': declaration(
    lookup,
    '.data-table-lookup__option:hover, .data-table-lookup__option--active',
    'background',
  ),
};

describe('DataTableLookup over the filters panel', () => {
  it('sits on the panel, painted with the table background', () => {
    expect(declaration(panel, '.data-table__drawer', 'background')).toBe('var(--background)');
    expect(Object.values(FILLS).every(Boolean)).toBe(true);
  });

  for (const theme of themes()) {
    it(`its search box and the option the arrows reach stand out from the panel — ${theme.name}`, () => {
      const scope = { ...theme.scope, ...TABLE };
      const under = colour('var(--background)', scope);
      const lost = Object.entries(FILLS)
        .map(([part, fill]) => ({ part, ratio: contrast(painted(fill ?? '', under, scope), under) }))
        .filter(({ ratio }) => ratio < FILL_SEPARATION)
        .map(({ part, ratio }) => `${part}: ${ratio.toFixed(2)}:1`);
      expect(lost).toEqual([]);
    });
  }
});
