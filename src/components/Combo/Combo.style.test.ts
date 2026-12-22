import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { componentCss, declaration } from '../__tests__/themeContrast';

const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'Combo.vue'));

describe('Combo: the name of what was chosen', () => {
  it('ends in «…» when it is longer than the field, never cut through a word', () => {
    expect(declaration(css, '.combo :deep(input)', 'text-overflow')).toBe('ellipsis');
  });
});
