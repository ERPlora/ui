// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { BRAND_BLUE } from '../shell/brandbook';
import { useTempTree } from './__tests__/tempTree';
import { offBrandFallbacks } from './brandFallbacks';
import * as testing from './index';

const variables = readFileSync(new URL('../shell/theme/variables.css', import.meta.url), 'utf8');
/** What the light block of the theme, or its 'aa' contrast, gives `token`. */
const themeValue = (token: string, aa = false): string => {
  const selector = aa ? ":root[data-ep-contrast='aa']:not([data-ep-palette]) {" : ':root {';
  const block = variables.slice(variables.indexOf(selector));
  return new RegExp(`${token}:\\s*([^;]+);`).exec(block)?.[1] as string;
};

describe('offBrandFallbacks', () => {
  const tree = useTempTree('erplora-brand-fallbacks-');

  it('reports a primary token whose fallback is a blue other than the theme’s, with its file and line', async () => {
    tree.put('a/page.css', '.a {\n  color: var(--ion-color-primary, #3880ff);\n}\n');
    tree.put('a/card.vue', '<style>\n.b { outline: 2px solid color-mix(in srgb, var(--ion-color-primary,#1496d6) 20%, transparent); }\n</style>\n');

    expect(await offBrandFallbacks({ root: tree.root, sources: ['a/*.css', 'a/*.vue'] })).toEqual({
      offBrand: [
        { file: 'a/card.vue', line: 2, token: '--ion-color-primary', fallback: '#1496d6' },
        { file: 'a/page.css', line: 2, token: '--ion-color-primary', fallback: '#3880ff' },
      ],
      emptyGlobs: [],
    });
  });

  it('takes the theme’s own values, written in any case or length, and its -rgb triple', async () => {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(BRAND_BLUE.slice(at, at + 2), 16));
    tree.put(
      'ok.css',
      [
        `.a { color: var(--ion-color-primary, ${BRAND_BLUE.toUpperCase()}); }`,
        `.b { background: rgba(var(--ion-color-primary-rgb, ${r},${g}, ${b}), 0.1); }`,
        '.c { color: var(--ion-color-primary-contrast, #fff); }',
        `.d { color: var(--ion-color-primary-shade, ${themeValue('--ion-color-primary-shade')}); }`,
      ].join('\n'),
    );

    expect(await offBrandFallbacks({ root: tree.root, sources: ['*.css'] })).toEqual({ offBrand: [], emptyGlobs: [] });
  });

  it('takes the accessible primary of the \'aa\' contrast, the panel’s', async () => {
    tree.put('panel.css', `.a { color: var(--ion-color-primary, ${themeValue('--ion-color-primary', true)}); }`);

    expect((await offBrandFallbacks({ root: tree.root, sources: ['*.css'] })).offBrand).toEqual([]);
  });

  it('reports an old -rgb triple and a hand-written tint of the --ep-primary tokens', async () => {
    tree.put('x.css', '.a { color: rgba(var(--ion-color-primary-rgb, 56, 128, 255), 0.2); background: var(--ep-primary-tint, #e3f2fa); }');

    expect((await offBrandFallbacks({ root: tree.root, sources: ['*.css'] })).offBrand).toEqual([
      { file: 'x.css', line: 1, token: '--ion-color-primary-rgb', fallback: '56, 128, 255' },
      { file: 'x.css', line: 1, token: '--ep-primary-tint', fallback: '#e3f2fa' },
    ]);
  });

  it('takes for an --ep-primary alias the theme does not declare the value of the Ionic token it stands for', async () => {
    tree.put(
      'alias.css',
      `.a { color: var(--ep-primary, ${BRAND_BLUE}); background: var(--ep-primary-contrast, #fff); }\n.b { color: var(--ep-primary, #1496d6); }`,
    );

    expect((await offBrandFallbacks({ root: tree.root, sources: ['*.css'] })).offBrand).toEqual([
      { file: 'alias.css', line: 2, token: '--ep-primary', fallback: '#1496d6' },
    ]);
  });

  it('leaves a fallback that is another token, and the tokens of other colours', async () => {
    tree.put('y.css', '.a { color: var(--ion-color-primary-shade, var(--ion-color-primary)); border-color: var(--ion-color-success, #3880ff); }');

    expect((await offBrandFallbacks({ root: tree.root, sources: ['*.css'] })).offBrand).toEqual([]);
  });

  it('skips tests and dependencies, and names a glob that matches nothing', async () => {
    tree.put('src/x.test.ts', 'const css = "var(--ion-color-primary, #3880ff)";');
    tree.put('node_modules/pkg/y.css', '.a { color: var(--ion-color-primary, #3880ff); }');

    expect(await offBrandFallbacks({ root: tree.root, sources: ['src/*.ts', 'node_modules/**/*.css', 'none/*.css'] })).toEqual({
      offBrand: [],
      emptyGlobs: ['src/*.ts', 'node_modules/**/*.css', 'none/*.css'],
    });
  });

  it('is part of @erplora/ui/testing', () => {
    expect(testing.offBrandFallbacks).toBe(offBrandFallbacks);
  });
});
