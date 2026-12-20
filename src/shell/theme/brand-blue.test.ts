// One brand blue, the logo's, and every blue of the ERPlora theme derived from it: the pressed and hover variants with
// Ionic's colour generator (12 % black, 10 % white), the dark and the accessible ones by measuring the contrast.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { BLACK, WHITE, colour, contrast, plain, themes, vars, type Rgb } from '../../components/__tests__/themeContrast';
import { offBrandBlues } from '../../testing/brandBlues';
import { BRAND_BLUE, BRAND_PALETTES } from '../brandbook';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const variables = plain(readFileSync(join(HERE, 'variables.css'), 'utf8'));
const logo = plain(readFileSync(join(HERE, 'erplora-logo.css'), 'utf8'));

const LIGHT = vars(variables, ':root');
const DARK = vars(variables, ':root.ion-palette-dark');
const AA_LIGHT = vars(variables, ":root[data-ep-contrast='aa']:not([data-ep-palette])");
const AA_DARK = vars(variables, ":root.ion-palette-dark[data-ep-contrast='aa']:not([data-ep-palette])");

const hex = (rgb: Rgb): string => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
const rgbOf = (value: string): Rgb => colour(value, {});
/** `percent` % of `value` over `other`, in whole numbers until the rounding: 25.5 has to round up, as in Ionic. */
const blend = (value: string, other: Rgb, percent: number): string => {
  const base = rgbOf(value);
  return hex(base.map((c, i) => (c * percent + other[i] * (100 - percent)) / 100) as Rgb);
};
const shade = (value: string): string => blend(value, BLACK, 88);
const tint = (value: string): string => blend(value, WHITE, 90);
const wash = (value: string, surface: string, percent: number): string => blend(value, rgbOf(surface), percent);

function toHsl(rgb: Rgb): [number, number, number] {
  const [r, g, b] = rgb.map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const sector = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [sector * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return hex([channel(0), channel(8), channel(4)]);
}

/** The brand if `passes` takes it; otherwise its hue and saturation at the first whole lightness that passes, going
 *  lighter (`step` 1) or darker (-1). */
function nearestPassing(passes: (value: string) => boolean, step: 1 | -1): string {
  if (passes(BRAND_BLUE)) return BRAND_BLUE;
  const [h, s, l] = toHsl(rgbOf(BRAND_BLUE));
  const start = step > 0 ? Math.ceil(l * 100) : Math.floor(l * 100);
  for (let percent = start; percent > 0 && percent < 100; percent += step) {
    const candidate = fromHsl(h, s, percent / 100);
    if (passes(candidate)) return candidate;
  }
  throw new Error(`no lightness of ${BRAND_BLUE} passes`);
}

/** A text colour reads ≥ 4.5:1 on the solid, its pressed shade and its hover tint. */
const readsOnAllStates = (text: string) => (solid: string): boolean =>
  [solid, shade(solid), tint(solid)].every((state) => contrast(rgbOf(text), rgbOf(state)) >= 4.5);

const DARK_INK = DARK['--ion-background-color'];
const DARK_PRIMARY = nearestPassing(readsOnAllStates(DARK_INK), 1);
const ACCESSIBLE = nearestPassing(readsOnAllStates('#ffffff'), -1);

/** The primary, its -rgb and its pressed and hover variants, as a block of the theme gives them. */
const primaryOf = (block: Record<string, string>) => ({
  solid: block['--ion-color-primary'],
  rgb: block['--ion-color-primary-rgb'],
  shade: block['--ion-color-primary-shade'],
  tint: block['--ion-color-primary-tint'],
});
const derived = (solid: string) => ({
  solid,
  rgb: rgbOf(solid).join(', '),
  shade: shade(solid),
  tint: tint(solid),
});

describe('the brand blue', () => {
  it('is the blue of the logo artwork, #0091ce, and the light primary of the ERPlora palette', () => {
    expect(BRAND_BLUE).toBe('#0091ce');
    const erplora = BRAND_PALETTES.find((palette) => palette.id === 'erplora');
    expect(erplora?.light.primary).toBe(BRAND_BLUE);
    expect(erplora?.dark.primary).toBe(DARK_PRIMARY);
  });

  it('paints the hub of the logo drawn in CSS in every theme, palette and contrast', () => {
    const accent = /--brand:\s*([^;]+);/.exec(logo)?.[1];
    expect(accent).toBeDefined();
    for (const theme of themes()) expect(hex(colour(accent as string, theme.scope)), theme.name).toBe(BRAND_BLUE);
  });

  it('is the light primary as is, with the pressed shade and the hover tint of Ionic', () => {
    expect(primaryOf(LIGHT)).toEqual(derived(BRAND_BLUE));
    expect(LIGHT['--ep-primary-brand']).toBe(BRAND_BLUE);
  });

  it('gives the dark primary: lightened to the first step where the dark ink reads 4.5:1 on it, pressed and hover', () => {
    expect(readsOnAllStates(DARK_INK)(BRAND_BLUE), 'the brand itself does not pass').toBe(false);
    expect(primaryOf(DARK)).toEqual(derived(DARK_PRIMARY));
    expect(primaryOf(AA_DARK)).toEqual(derived(DARK_PRIMARY));
    expect(AA_DARK['--ion-color-primary-contrast']).toBe(DARK_INK);
  });

  it('gives the accessible primary: darkened to the first step where white reads 4.5:1 on it, pressed and hover', () => {
    expect(readsOnAllStates('#ffffff')(BRAND_BLUE), 'the brand itself does not pass').toBe(false);
    expect(primaryOf(AA_LIGHT)).toEqual(derived(ACCESSIBLE));
    expect(AA_LIGHT['--ion-color-primary-contrast']).toBe('#ffffff');
    expect(LIGHT['--ep-primary-accessible']).toBe(ACCESSIBLE);
  });

  it('washes the primary tint over the card: 12 % of the brand in light, 14 % of the dark primary in dark', () => {
    expect(LIGHT['--ep-primary-tint']).toBe(wash(BRAND_BLUE, LIGHT['--ion-card-background'], 12));
    expect(DARK['--ep-primary-tint']).toBe(wash(DARK_PRIMARY, DARK['--ion-card-background'], 14));
  });

  it('is the only blue the library writes by hand: no other fallback or declared value of a primary token, no older blue', async () => {
    expect(await offBrandBlues({ root: ROOT, sources: ['src/**/*.vue', 'src/**/*.css'] })).toEqual({ offBrand: [], emptyGlobs: [] });
  });
});
