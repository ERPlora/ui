// The notice is small print under a form, on whatever surface the form sits: it must reach WCAG AA (4.5:1) in light
// and dark, with the shell's theme and every optional palette, read from the stylesheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { colour, componentCss, contrast, declaration, surfacesOf, themes } from '../__tests__/themeContrast';

const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'RecaptchaNotice.vue'));
const AA = 4.5;

describe('RecaptchaNotice colours', () => {
  it('paints its text and its links with the theme’s muted text', () => {
    expect(declaration(css, '.recaptcha-notice', 'color')).toBe('var(--ep-text-muted)');
    expect(declaration(css, '.recaptcha-notice a', 'color')).toBe('inherit');
  });

  for (const theme of themes()) {
    it(`reaches AA on every surface — ${theme.name}`, () => {
      const failures = surfacesOf(theme).flatMap((surface) => {
        const ratio = contrast(colour('var(--ep-text-muted)', theme.scope), colour(`var(${surface})`, theme.scope));
        return ratio < AA ? [`${surface}: ${ratio.toFixed(2)}:1`] : [];
      });
      expect(failures).toEqual([]);
    });
  }
});
