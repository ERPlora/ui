// Ionic writes the text of a coloured piece with the colour itself, and the yellow of the warnings reads 2:1 on white:
// polish.css gives those pieces the text colour of the warnings. happy-dom applies no CSS, so this reads the rule.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { colour, contrast, mix, plain, surfacesOf, themes } from '../../components/__tests__/themeContrast';

const HERE = dirname(fileURLToPath(import.meta.url));
const polish = plain(readFileSync(join(HERE, 'polish.css'), 'utf8'));
/** What Ionic washes a coloured chip with. */
const CHIP_WASH = 0.08;

describe('a piece of Ionic in the colour of a warning', () => {
  it('writes its text with --ep-warning-text: a chip, a text, a note, a label', () => {
    const rule = /:is\(ion-chip, ion-text, ion-note, ion-label\)\.ion-color-warning\s*\{([^}]*)\}/.exec(polish);
    expect(rule?.[1].trim()).toBe('color: var(--ep-warning-text);');
  });

  it('reads at AA on the wash of a chip, in every theme', () => {
    const failures = themes().flatMap((theme) =>
      surfacesOf(theme).flatMap((surface) => {
        const wash = mix(colour('var(--ion-color-warning)', theme.scope), colour(`var(${surface})`, theme.scope), CHIP_WASH);
        const ratio = contrast(colour('var(--ep-warning-text)', theme.scope), wash);
        return ratio < 4.5 ? [`${theme.name}, ${surface}: ${ratio.toFixed(2)}:1`] : [];
      }),
    );
    expect(failures).toEqual([]);
  });
});
