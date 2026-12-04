// Every text of an internal note (the note, «Internal note», who wrote it and when) must reach WCAG AA (4.5:1) on its
// yellow card, and its bin 3:1, in light and dark, with the shell's theme and every optional palette, read from the
// real stylesheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { colour, componentCss, contrast, declaration, themes, vars } from '../__tests__/themeContrast';

const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'InboxNote.vue'));
const NOTE = vars(css, '.inbox-note');
const INKS = { '--note-text': 4.5, '--note-muted': 4.5, '--note-bin': 3 };

describe('InboxNote colours', () => {
  it('paints the card and its texts with the colours measured below', () => {
    const of = (part: string, property: string) => declaration(css, part, property);
    expect([of('.inbox-note', 'background'), of('.inbox-note', 'color')]).toEqual(['var(--note)', 'var(--note-text)']);
    expect([of('.inbox-note__kind', 'color'), of('.inbox-note__meta', 'color')]).toEqual(['var(--note-muted)', 'var(--note-muted)']);
    expect(of('.inbox-note__delete', '--color')).toBe('var(--note-bin)');
  });

  for (const theme of themes()) {
    it(`every text reaches AA on the note — ${theme.name}`, () => {
      const scope = { ...theme.scope, ...NOTE };
      const failures = Object.entries(INKS).flatMap(([ink, least]) => {
        const ratio = contrast(colour(`var(${ink})`, scope), colour('var(--note)', scope));
        return ratio < least ? [`${ink}: ${ratio.toFixed(2)}:1`] : [];
      });
      expect(failures, failures.join('; ')).toEqual([]);
    });
  }
});
