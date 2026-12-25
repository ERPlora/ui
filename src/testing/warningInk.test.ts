import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { paleWarningInks } from './warningInk';

const LIBRARY = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'warning-ink-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function write(file: string, text: string): void {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
}

const read = (): ReturnType<typeof paleWarningInks> => paleWarningInks({ root, sources: ['src/**/*.{vue,css}'] });

describe('paleWarningInks (text and icons written with the yellow of the warnings)', () => {
  it('finds the yellow, its pressed and its hover as the colour of a rule or of an Ionic control, with its line', async () => {
    write(
      'src/a.css',
      [
        '.a { color: var(--ion-color-warning-shade, #8a6d00); }',
        '.b { --color: var(--ion-color-warning); }',
        '.c {',
        '  color:',
        '    var( --ion-color-warning-tint );',
        '}',
        '.d { color: color-mix(in srgb, var(--ion-color-warning) 80%, black); }',
      ].join('\n'),
    );
    expect(await read()).toEqual({
      pale: [
        { file: 'src/a.css', line: 1, value: 'var(--ion-color-warning-shade, #8a6d00)' },
        { file: 'src/a.css', line: 2, value: 'var(--ion-color-warning)' },
        { file: 'src/a.css', line: 4, value: 'var( --ion-color-warning-tint )' },
        { file: 'src/a.css', line: 7, value: 'color-mix(in srgb, var(--ion-color-warning) 80%, black)' },
      ],
      emptyGlobs: [],
    });
  });

  it('finds it in the inline style of a template', async () => {
    write('src/A.vue', '<template>\n  <p style="color: var(--ion-color-warning)">x</p>\n</template>\n');
    expect((await read()).pale).toEqual([{ file: 'src/A.vue', line: 2, value: 'var(--ion-color-warning)' }]);
  });

  it('leaves the yellow where it is not ink: a background, a border, the text over the yellow, a comment', async () => {
    write(
      'src/a.css',
      [
        '.a { background: var(--ion-color-warning); color: var(--ion-color-warning-contrast, #000); }',
        '.b { border-left-color: var(--ion-color-warning); --border-color: var(--ion-color-warning-shade); }',
        '.c { color: var(--ep-warning-text); }',
        '/* color: var(--ion-color-warning-shade) */',
      ].join('\n'),
    );
    expect((await read()).pale).toEqual([]);
  });

  it('reports a glob that reads nothing, so a moved folder does not turn it into a no-op', async () => {
    expect((await read()).emptyGlobs).toEqual(['src/**/*.{vue,css}']);
  });

  it('finds none in the library', async () => {
    expect(await paleWarningInks({ root: LIBRARY, sources: ['src/**/*.vue', 'src/**/*.css'] })).toEqual({
      pale: [],
      emptyGlobs: [],
    });
  });
});
