// Ionic paints its secondary text with greys of its own ramp, and its iOS ones are paler than Android's: a grey the
// theme leaves undeclared shows Ionic's fallback, 2.4:1 on white. happy-dom applies no CSS, so this reads the colours
// from the iOS styles Ionic ships in its components and measures them against the shell's theme.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { blocks, colour, contrast, declaration, plain, surfacesOf, themes } from '../../components/__tests__/themeContrast';

const AA_TEXT = 4.5;
const HERE = dirname(fileURLToPath(import.meta.url));
const polish = plain(readFileSync(join(HERE, 'polish.css'), 'utf8'));
const ionicVue = createRequire(import.meta.url).resolve('@ionic/vue/package.json');
const COMPONENTS = join(dirname(createRequire(ionicVue).resolve('@ionic/core/package.json')), 'components');

/** What is not text to read on a page: what is off, a spinner, and pieces with a dark or tinted background of their own. */
const NOT_PAGE_TEXT = /disabled|breadcrumb|toast|:host\(\.ion-color|adjacent-day|::slotted\(ion-icon\)|ion-spinner/;

interface Ink {
  readonly rule: string;
  readonly value: string;
}

/** The text colours that `css` takes from the ramp of greys. */
const greyInks = (piece: string, css: string): Ink[] =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) =>
    [...body.matchAll(/(?:^|;)(?:--)?color:([^;]*--ion-color-step-[^;]*)/g)].map(([, value]) => ({
      rule: `${piece} ${selector.trim()}`,
      value,
    })),
  );

/** Every one of the iOS styles of Ionic's components. */
function iosInks(): Ink[] {
  return readdirSync(COMPONENTS)
    .filter((file) => file.endsWith('.js'))
    .flatMap((file) => {
      const source = readFileSync(join(COMPONENTS, file), 'utf8');
      const piece = /\],"(ion-[\w-]+)"|,"(ion-[\w-]+)",\{/.exec(source)?.slice(1).find(Boolean) ?? file;
      return [...source.matchAll(/\bios:(["'])((?:(?!\1)[^\\]|\\.)*)\1/g)].flatMap(([, , css]) => greyInks(piece, css));
    })
    .filter(({ rule }) => !NOT_PAGE_TEXT.test(rule));
}

describe('the greys Ionic writes with in iOS', () => {
  const inks = iosInks();

  it('are read from the note, the second line of a label, the sheet of actions and the calendar', () => {
    expect(inks.some(({ rule }) => rule === 'ion-note :host')).toBe(true);
    expect(inks.some(({ rule }) => rule.includes('ion-label-ios-s>p'))).toBe(true);
    expect(inks.some(({ rule }) => rule.includes('.action-sheet-title'))).toBe(true);
    expect(inks.some(({ rule }) => rule.includes('.calendar-days-of-week'))).toBe(true);
  });

  it('read at AA on every surface, in every theme', () => {
    const failures = themes().flatMap((theme) =>
      surfacesOf(theme).flatMap((surface) => {
        const background = colour(`var(${surface})`, theme.scope);
        return inks
          .filter(({ rule }) => !rule.includes('.calendar-days-of-week'))
          .map(({ rule, value }) => ({ rule, ratio: contrast(colour(value, theme.scope), background) }))
          .filter(({ ratio }) => ratio < AA_TEXT)
          .map(({ rule, ratio }) => `${theme.name}, ${surface}, ${rule}: ${ratio.toFixed(2)}:1`);
      }),
    );
    expect(failures).toEqual([]);
  });

  // The grey of the weekdays is also that of borders and backgrounds, so only their own part changes.
  it('are not those of the weekdays over a calendar, which take the secondary text', () => {
    expect(declaration(polish, 'ion-datetime::part(calendar-days-of-week)', 'color')).toBe('var(--ep-text-muted)');
  });

  it('leave the handle of a sheet in the pale grey Ionic gives it', () => {
    expect(blocks(polish, 'ion-modal::part(handle)')).toHaveLength(1);
    expect(declaration(polish, 'ion-modal::part(handle)', 'background')).toBe(
      'var(--ion-background-color-step-350, #c0c0be)',
    );
  });
});
