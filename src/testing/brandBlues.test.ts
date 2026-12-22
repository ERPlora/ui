// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { BRAND_BLUE } from '../shell/brandbook';
import { useTempTree } from './__tests__/tempTree';
import { offBrandBlues } from './brandBlues';
import * as testing from './index';

const variables = readFileSync(new URL('../shell/theme/variables.css', import.meta.url), 'utf8');
const AA_LIGHT = ":root[data-ep-contrast='aa']:not([data-ep-palette]) {";
const DARK = ':root.ion-palette-dark {';
const AA_DARK = ":root.ion-palette-dark[data-ep-contrast='aa']:not([data-ep-palette]) {";
/** What the block opened by `selector` gives `token`. */
const themeValue = (token: string, selector = ':root {'): string => {
  const block = variables.slice(variables.indexOf(selector));
  return new RegExp(`${token}:\\s*([^;]+);`).exec(block)?.[1] as string;
};
const scan = async (root: string, sources = ['*.css']) => (await offBrandBlues({ root, sources })).offBrand;

describe('offBrandBlues', () => {
  const tree = useTempTree('erplora-brand-blues-');

  it('reports a primary token whose fallback is a blue other than the theme’s, with its file and line', async () => {
    tree.put('a/page.css', '.a {\n  color: var(--ion-color-primary, #3880ff);\n}\n');
    tree.put('a/card.vue', '<style>\n.b { outline: 2px solid color-mix(in srgb, var(--ion-color-primary,#1496d6) 20%, transparent); }\n</style>\n');

    expect(await offBrandBlues({ root: tree.root, sources: ['a/*.css', 'a/*.vue'] })).toEqual({
      offBrand: [
        { file: 'a/card.vue', line: 2, kind: 'fallback', token: '--ion-color-primary', value: '#1496d6' },
        { file: 'a/page.css', line: 2, kind: 'fallback', token: '--ion-color-primary', value: '#3880ff' },
      ],
      emptyGlobs: [],
    });
  });

  it('takes the theme’s own values, written in any case or length, as rgb() or as its -rgb triple', async () => {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(BRAND_BLUE.slice(at, at + 2), 16));
    tree.put(
      'ok.css',
      [
        `.a { color: var(--ion-color-primary, ${BRAND_BLUE.toUpperCase()}); }`,
        `.b { background: rgba(var(--ion-color-primary-rgb, ${r},${g}, ${b}), 0.1); }`,
        '.c { color: var(--ion-color-primary-contrast, #fff); }',
        `.d { color: var(--ion-color-primary-shade, ${themeValue('--ion-color-primary-shade')}); }`,
        `.e { color: var(--ion-color-primary, rgb(${r} ${g} ${b})); }`,
        `.f { color: var(--ion-color-primary, rgb(${r} ${g} ${b} / 100%)); }`,
      ].join('\n'),
    );

    expect(await scan(tree.root)).toEqual([]);
  });

  it('takes the accessible primary of the \'aa\' contrast, the panel’s, and the values of the dark blocks', async () => {
    tree.put(
      'panel.css',
      `.a { color: var(--ion-color-primary, ${themeValue('--ion-color-primary', AA_LIGHT)}); }\n` +
        `.b { color: var(--ion-color-primary, ${themeValue('--ion-color-primary', DARK)}); }\n` +
        `.c { background: var(--ep-primary-tint, ${themeValue('--ep-primary-tint', DARK)}); }\n` +
        `.d { color: var(--ion-color-primary-contrast, ${themeValue('--ion-color-primary-contrast', AA_DARK)}); }`,
    );

    expect(await scan(tree.root)).toEqual([]);
  });

  it('reports an old -rgb triple, an rgb() of another blue, a see-through brand blue and a hand-written tint of the --ep-primary tokens', async () => {
    tree.put(
      'x.css',
      '.a { color: rgba(var(--ion-color-primary-rgb, 56, 128, 255), 0.2); background: var(--ep-primary-tint, #e3f2fa); }\n' +
        '.b { color: var(--ion-color-primary, rgb(56, 128, 255)); }\n' +
        `.c { color: var(--ion-color-primary, rgba(0, 145, 206, 0.5)); }`,
    );

    expect(await scan(tree.root)).toEqual([
      { file: 'x.css', line: 1, kind: 'fallback', token: '--ion-color-primary-rgb', value: '56, 128, 255' },
      { file: 'x.css', line: 1, kind: 'fallback', token: '--ep-primary-tint', value: '#e3f2fa' },
      { file: 'x.css', line: 2, kind: 'fallback', token: '--ion-color-primary', value: 'rgb(56, 128, 255)' },
      { file: 'x.css', line: 3, kind: 'fallback', token: '--ion-color-primary', value: 'rgba(0, 145, 206, 0.5)' },
    ]);
  });

  it('takes for an --ep-primary alias the theme does not declare the value of the Ionic token it stands for', async () => {
    tree.put(
      'alias.css',
      `.a { color: var(--ep-primary, ${BRAND_BLUE}); background: var(--ep-primary-contrast, #fff); }\n.b { color: var(--ep-primary, #2c7be5); }`,
    );

    expect(await scan(tree.root)).toEqual([
      { file: 'alias.css', line: 2, kind: 'fallback', token: '--ep-primary', value: '#2c7be5' },
    ]);
  });

  it('reports a primary token declared by hand with a value the theme does not give it', async () => {
    tree.put('controls.css', '.x { color: red; }\n:root { --ion-color-primary: #2c7be5; }\n');
    tree.put('gate.css', ':root {\n  --ep-primary: #2c7be5;\n  --ion-color-primary-rgb: 56, 128, 255;\n}\n');

    expect(await scan(tree.root)).toEqual([
      { file: 'controls.css', line: 2, kind: 'declaration', token: '--ion-color-primary', value: '#2c7be5' },
      { file: 'gate.css', line: 2, kind: 'declaration', token: '--ep-primary', value: '#2c7be5' },
      { file: 'gate.css', line: 3, kind: 'declaration', token: '--ion-color-primary-rgb', value: '56, 128, 255' },
    ]);
  });

  it('takes a declaration with the theme’s value in light, dark or the \'aa\' contrast, and one that reads a token', async () => {
    tree.put(
      'gate.css',
      [
        `:root { --ion-color-primary: ${BRAND_BLUE}; --ep-primary: ${themeValue('--ion-color-primary', AA_LIGHT)}; }`,
        `.ion-palette-dark { --ep-primary: ${themeValue('--ion-color-primary', DARK)}; }`,
        ':root { --ep-primary: var(--ion-color-primary); --ep-primary-tint: color-mix(in srgb, var(--ion-color-primary) 12%, white); }',
        '/* --ion-color-primary: #2c7be5; the old value, in a comment */',
      ].join('\n'),
    );

    expect(await scan(tree.root)).toEqual([]);
  });

  it('reports a colour written with a blue the ERPlora theme painted before, by hex or by rgb(), once', async () => {
    tree.put(
      'landing.css',
      [
        '.focus { box-shadow: 0 0 0 3px rgba(20, 150, 214, 0.14); }',
        '.old { border-color: #1496D6; }',
        '.twice { color: var(--ion-color-primary, #2aa6e4); }',
        '.info { color: #0ea5e9; }',
      ].join('\n'),
    );

    expect(await scan(tree.root)).toEqual([
      { file: 'landing.css', line: 1, kind: 'former', token: null, value: 'rgba(20, 150, 214, 0.14)' },
      { file: 'landing.css', line: 2, kind: 'former', token: null, value: '#1496D6' },
      { file: 'landing.css', line: 3, kind: 'fallback', token: '--ion-color-primary', value: '#2aa6e4' },
    ]);
  });

  it('leaves a fallback that is another token, and the tokens of other colours', async () => {
    tree.put('y.css', '.a { color: var(--ion-color-primary-shade, var(--ion-color-primary)); border-color: var(--ion-color-success, #3880ff); }');

    expect(await scan(tree.root)).toEqual([]);
  });

  it('skips tests and dependencies, and names a glob that matches nothing', async () => {
    tree.put('src/x.test.ts', 'const css = "var(--ion-color-primary, #3880ff)";');
    tree.put('node_modules/pkg/y.css', '.a { color: var(--ion-color-primary, #3880ff); }');

    expect(await offBrandBlues({ root: tree.root, sources: ['src/*.ts', 'node_modules/**/*.css', 'none/*.css'] })).toEqual({
      offBrand: [],
      emptyGlobs: ['src/*.ts', 'node_modules/**/*.css', 'none/*.css'],
    });
  });

  it('is part of @erplora/ui/testing', () => {
    expect(testing.offBrandBlues).toBe(offBrandBlues);
  });
});
