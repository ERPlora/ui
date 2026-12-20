// Shared by this package and the apps that use it. The theme declares every primary token, so a colour written by hand
// as the fallback of one is only seen when the theme is missing, and then it has to be the theme's own value: an older
// blue left there is a second brand blue waiting to show.
// Node only (it reads the disk): import it from tests, never from app code.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readSources, type SourceOptions } from './sourceFiles';

const THEME = join(dirname(fileURLToPath(import.meta.url)), '..', 'shell', 'theme', 'variables.css');
/** The blocks a light page shows: the brand theme and its 'aa' contrast, the panel's. */
const LIGHT_BLOCKS = [':root', ":root[data-ep-contrast='aa']:not([data-ep-palette])"];
const PRIMARY_TOKEN = /^--(?:ion-color-primary|ep-primary)[\w-]*$/;
/** `var(--token, fallback)` of a primary token whose fallback is a hex colour or an `r, g, b` triple. */
const FALLBACK = /var\(\s*(--(?:ion-color-primary|ep-primary)[\w-]*)\s*,\s*(#[0-9a-f]{3,8}|\d+\s*,\s*\d+\s*,\s*\d+)\s*\)/gi;

export interface OffBrandFallback {
  /** Relative to `root`, with `/`. */
  readonly file: string;
  readonly line: number;
  readonly token: string;
  /** As written. */
  readonly fallback: string;
}

export interface BrandFallbackResult {
  /** Each fallback that is not the theme's value of its token, by file and position. */
  readonly offBrand: OffBrandFallback[];
  /** Globs that matched no file: the guardrail would pass vacuously on them. */
  readonly emptyGlobs: string[];
}

/** `#FFF` and `#ffffff`, `0,145, 206` and `0, 145, 206` are the same value. */
function normal(value: string): string {
  const v = value.trim().toLowerCase().replace(/\s*,\s*/g, ', ');
  return /^#[0-9a-f]{3}$/.test(v) ? `#${[...v.slice(1)].map((c) => c + c).join('')}` : v;
}

/** The values the theme gives each primary token on a light page. */
function themeValues(): Map<string, Set<string>> {
  const css = readFileSync(THEME, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const values = new Map<string, Set<string>>();
  for (const selector of LIGHT_BLOCKS) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const body = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      if (PRIMARY_TOKEN.test(name)) values.set(name, (values.get(name) ?? new Set<string>()).add(normal(value)));
    }
  }
  return values;
}

/** What `token` may fall back to: the theme's value, or for an `--ep-primary` alias the theme does not declare (the
 *  public web's `--ep-primary-contrast`), the value of the Ionic token it stands for. */
const acceptedFor = (token: string, values: Map<string, Set<string>>): Set<string> | undefined =>
  values.get(token) ?? values.get(token.replace(/^--ep-primary/, '--ion-color-primary'));

function offBrandIn(file: string, text: string, values: Map<string, Set<string>>): OffBrandFallback[] {
  return [...text.matchAll(FALLBACK)]
    .filter(([, token, fallback]) => !acceptedFor(token, values)?.has(normal(fallback)))
    .map((match) => ({
      file,
      line: text.slice(0, match.index).split('\n').length,
      token: match[1],
      fallback: match[2].trim(),
    }));
}

/**
 * Reads every file the `sources` globs match under `root` (tests and `node_modules` aside) and reports each primary
 * token (`--ion-color-primary*`, `--ep-primary-*`) whose fallback is a colour the theme does not give it. A glob that
 * matches nothing (or only skipped files) goes to `emptyGlobs`, so a moved folder cannot turn the guardrail into a no-op.
 */
export async function offBrandFallbacks({ root, sources }: SourceOptions): Promise<BrandFallbackResult> {
  const { files, texts, emptyGlobs } = await readSources({ root, sources });
  const values = themeValues();
  return { offBrand: files.flatMap((file, index) => offBrandIn(file, texts[index], values)), emptyGlobs };
}
