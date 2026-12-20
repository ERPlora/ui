// Shared by this package and the apps that use it: the blues of the ERPlora theme live in its sheets, and a sheet that
// writes one by hand (as the fallback of a primary token, as the token's own value, or as an older brand blue) keeps a
// second brand blue waiting to show.
// Node only (it reads the disk): import it from tests, never from app code.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readSources, type SourceOptions } from './sourceFiles';

const THEME_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'shell', 'theme');
/** Where the theme declares its tokens and the optional palettes theirs. */
const THEME_SHEETS = new Set(['variables.css', 'palettes.css'].map((sheet) => join(THEME_DIR, sheet)));
/** The blocks of the ERPlora theme: light, dark, and both with the 'aa' contrast. */
const BLOCKS = [
  ':root',
  ':root.ion-palette-dark',
  ":root[data-ep-contrast='aa']:not([data-ep-palette])",
  ":root.ion-palette-dark[data-ep-contrast='aa']:not([data-ep-palette])",
];
/** The blues the theme painted before its brand blue became the logo's: light, dark and accessible, with their
 *  pressed, hover and tint. Written anywhere, by hex or by rgb(), one of them is an old brand blue left behind. */
const FORMER_BLUES = new Set([
  '#1496d6', '#1284bc', '#2ca1da', '#2aa6e4', '#2592c9', '#3fafe7', '#0e78ad', '#0d6a98', '#127db3', '#e3f2fa', '#192c38',
]);
const TOKEN = String.raw`--(?:ion-color-primary|ep-primary)[\w-]*`;
const COLOUR = String.raw`#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|\d+\s*,\s*\d+\s*,\s*\d+`;
const FALLBACK = new RegExp(String.raw`var\(\s*(${TOKEN})\s*,\s*(${COLOUR})\s*\)`, 'gi');
const DECLARATION = new RegExp(String.raw`(?<![\w-])(${TOKEN})\s*:\s*(${COLOUR})\s*(?=[;}!]|$)`, 'gim');
const WRITTEN_COLOUR = /#[0-9a-f]{6}\b|rgba?\([^()]*\)/gi;
const RGB = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)$/;

export interface OffBrandBlue {
  /** Relative to `root`, with `/`. */
  readonly file: string;
  readonly line: number;
  /** A primary token's fallback, a primary token declared by hand, or an older brand blue written anywhere. */
  readonly kind: 'fallback' | 'declaration' | 'former';
  /** The primary token, or `null` for an older brand blue. */
  readonly token: string | null;
  /** As written. */
  readonly value: string;
}

export interface BrandBluesResult {
  /** Each blue that is not the theme's, by file and position. */
  readonly offBrand: OffBrandBlue[];
  /** Globs that matched no file: the guardrail would pass vacuously on them. */
  readonly emptyGlobs: string[];
}

type Values = Map<string, Set<string>>;
interface Hit extends Omit<OffBrandBlue, 'file' | 'line'> {
  readonly start: number;
  readonly end: number;
  readonly off: boolean;
}

const hex = (channels: string[]): string => `#${channels.map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
const opaque = (alpha: string | undefined, percent: string): boolean =>
  alpha === undefined || Number(alpha) === (percent ? 100 : 1);

/** One spelling per colour: `#FFF` is `#ffffff`, an opaque `rgb(0 145 206)` is `#0091ce`, `0,145, 206` is `0, 145, 206`. */
function canonical(value: string): string {
  const v = value.trim().toLowerCase().replace(/\s*,\s*/g, ', ');
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${[...v.slice(1)].map((c) => c + c).join('')}`;
  const rgb = RGB.exec(v);
  return rgb && opaque(rgb[4], rgb[5]) ? hex(rgb.slice(1, 4)) : v;
}

/** The colour of `value` whatever its transparency, as `#rrggbb`. */
const colourOf = (value: string): string => {
  const rgb = RGB.exec(value.trim().toLowerCase());
  return rgb ? hex(rgb.slice(1, 4)) : value.toLowerCase();
};

/** The values the ERPlora theme gives each primary token, in every block. */
function themeValues(): Values {
  const css = readFileSync(join(THEME_DIR, 'variables.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const values: Values = new Map();
  for (const selector of BLOCKS) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const body = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      if (new RegExp(`^${TOKEN}$`).test(name)) values.set(name, (values.get(name) ?? new Set<string>()).add(canonical(value)));
    }
  }
  return values;
}

/** What `token` may hold: the theme's values, or for an `--ep-primary` alias the theme does not declare (the public
 *  web's `--ep-primary`), those of the Ionic token it stands for. */
const acceptedFor = (token: string, values: Values): Set<string> | undefined =>
  values.get(token) ?? values.get(token.replace(/^--ep-primary/, '--ion-color-primary'));

const TOKEN_PATTERNS = [
  ['fallback', FALLBACK],
  ['declaration', DECLARATION],
] as const;

function tokenHits(css: string, values: Values): Hit[] {
  return TOKEN_PATTERNS.flatMap(([kind, pattern]) =>
    [...css.matchAll(pattern)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      kind,
      token: m[1],
      value: m[2].trim(),
      off: !acceptedFor(m[1], values)?.has(canonical(m[2])),
    })),
  );
}

function formerHits(css: string, taken: Hit[]): Hit[] {
  return [...css.matchAll(WRITTEN_COLOUR)]
    .filter((m) => !taken.some((hit) => m.index >= hit.start && m.index < hit.end))
    .map((m) => ({ start: m.index, end: m.index + m[0].length, kind: 'former' as const, token: null, value: m[0], off: true }))
    .filter((hit) => FORMER_BLUES.has(colourOf(hit.value)));
}

function offBrandIn(file: string, text: string, values: Values): OffBrandBlue[] {
  // Comments out, each character kept as a space so that every line keeps its number.
  const css = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const tokens = tokenHits(css, values);
  return [...tokens, ...formerHits(css, tokens)]
    .filter((hit) => hit.off)
    .sort((a, b) => a.start - b.start)
    .map(({ start, kind, token, value }) => ({ file, line: css.slice(0, start).split('\n').length, kind, token, value }));
}

/**
 * Reads every file the `sources` globs match under `root` (tests and `node_modules` aside; the theme's own sheets too,
 * which are where its blues are declared) and reports each blue written by hand that is not the theme's: the fallback
 * or the declared value of a primary token (`--ion-color-primary*`, `--ep-primary*`) the theme does not give it, and
 * any older brand blue. A glob that matches nothing goes to `emptyGlobs`, so a moved folder cannot turn the guardrail
 * into a no-op.
 */
export async function offBrandBlues({ root, sources }: SourceOptions): Promise<BrandBluesResult> {
  const { files, texts, emptyGlobs } = await readSources({ root, sources });
  const values = themeValues();
  const offBrand = files.flatMap((file, index) =>
    THEME_SHEETS.has(resolve(root, file)) ? [] : offBrandIn(file, texts[index], values),
  );
  return { offBrand, emptyGlobs };
}
