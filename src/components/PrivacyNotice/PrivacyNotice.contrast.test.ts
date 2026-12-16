// The notice is small print, so its text and its link must each reach WCAG AA (4.5:1) on every surface it sits on, in
// light and dark, with the shell's theme and every optional palette, read from the real stylesheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { colour, componentCss, contrast, declaration, surfacesOf, themes } from '../__tests__/themeContrast';

const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'PrivacyNotice.vue'));
const INKS = {
  text: declaration(css, '.privacy-notice', 'color') ?? '',
  link: declaration(css, '.privacy-notice__link', 'color') ?? '',
};

describe('PrivacyNotice colours', () => {
  it('paints the text and the link with theme colours', () => {
    expect(Object.values(INKS)).toEqual([expect.stringMatching(/^var\(--/), expect.stringMatching(/^var\(--/)]);
  });

  for (const theme of themes()) {
    it(`the text and the link reach AA (4.5:1) on every surface — ${theme.name}`, () => {
      const failures = Object.entries(INKS).flatMap(([part, ink]) =>
        surfacesOf(theme).flatMap((surface) => {
          const ratio = contrast(colour(ink, theme.scope), colour(`var(${surface})`, theme.scope));
          return ratio < 4.5 ? [`${part} on ${surface}: ${ratio.toFixed(2)}:1`] : [];
        }),
      );
      expect(failures, failures.join('; ')).toEqual([]);
    });
  }
});
