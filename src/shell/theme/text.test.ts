// happy-dom lays nothing out: these read the rules, and the Hub's browser checks measure the texts.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';

import { themeSheet, valueOf } from './__tests__/sheetRules';

const HERE = dirname(fileURLToPath(import.meta.url));
const css = themeSheet('text.css');

/** What the browser computes for the element with the class `target` in `html`, with the sheet applied. */
async function computed(html: string, properties: readonly string[]): Promise<Record<string, string>> {
  const win = new Window({ width: 1440, height: 900 });
  win.document.head.innerHTML = `<style>${css}</style>`;
  win.document.body.innerHTML = html;
  const style = win.getComputedStyle(win.document.querySelector('.target')!);
  const values = Object.fromEntries(properties.map((property) => [property, style.getPropertyValue(property)]));
  await win.happyDOM.close();
  return values;
}

describe('text.css: how a text wraps, shrinks and is cut, said once', () => {
  it('loads with the shell, before the sheets whose own rules win over it', () => {
    const imports = [...readFileSync(join(HERE, '../createShell.ts'), 'utf8').matchAll(/import '\.\/theme\/([\w-]+\.css)'/g)].map((m) => m[1]);
    expect(imports).toContain('text.css');
    expect(imports.indexOf('text.css')).toBeLessThan(imports.indexOf('polish.css'));
  });

  it('every text breaks between words, and inside one only when it is wider than a whole line', () => {
    expect(valueOf(css, 'body', 'overflow-wrap')).toBe('break-word');
    expect(css, 'a box never shrinks under its longest word because of its text').not.toMatch(/anywhere|break-all/);
  });

  it('a whole datum is one box as wide as the line at most', async () => {
    expect(await computed('<p><b class="ep-text-whole target">20261231-0005</b></p>', ['display', 'max-width', 'overflow-wrap'])).toEqual({
      display: 'inline-block',
      'max-width': '100%',
      'overflow-wrap': 'break-word',
    });
  });

  it('in a one-line text a whole datum is plain text: the «…» would take a box away entire', async () => {
    const html = '<p class="ep-text-one-line">Propina de <b class="ep-text-whole target">20261231-0005</b></p>';
    expect(await computed(html, ['display'])).toEqual({ display: 'inline' });
  });

  it('in a two-line text a whole datum is text that never wraps: the «…» cuts its end, and it still goes whole to the next line', async () => {
    const html = '<p class="ep-text-two-lines">Propina de <b class="ep-text-whole target">20261231-0005</b></p>';
    expect(await computed(html, ['display', 'white-space'])).toEqual({ display: 'inline', 'white-space': 'nowrap' });
  });

  it('a short label never breaks inside a word', async () => {
    expect(await computed('<button class="ep-text-words target">Transferencia</button>', ['overflow-wrap', 'word-break'])).toEqual({
      'overflow-wrap': 'normal',
      'word-break': 'normal',
    });
  });

  it("a footer tab's label, whose markup each app writes, is one of those", () => {
    expect(valueOf(css, 'ion-footer .tabbar ion-label', 'overflow-wrap')).toBe('normal');
    expect(valueOf(css, 'ion-footer .tabbar ion-label', 'word-break')).toBe('normal');
  });

  it('a text cut to one line gives up its room and ends in «…»', async () => {
    const wanted = { display: 'block', 'min-width': '0', overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' };
    for (const [property, value] of Object.entries(wanted)) expect(valueOf(css, '.ep-text-one-line', property), property).toBe(value);
  });

  it('a text cut to two lines gives up its room, and a word wider than it ends in «…» instead of breaking', () => {
    const wanted = {
      display: '-webkit-box',
      '-webkit-box-orient': 'vertical',
      '-webkit-line-clamp': '2',
      'line-clamp': '2',
      'min-width': '0',
      overflow: 'hidden',
      'text-overflow': 'ellipsis',
      'white-space': 'normal',
      'overflow-wrap': 'normal',
      'word-break': 'normal',
    };
    for (const [property, value] of Object.entries(wanted)) expect(valueOf(css, '.ep-text-two-lines', property), property).toBe(value);
  });

  it('a copy of what a text box holds, laid over it, wraps where the box does: as Ionic writes its textarea', async () => {
    const ionic = ionicStyles('textarea/textarea.ios.css');
    const wanted = Object.fromEntries(['white-space', 'word-break'].map((property) => [property, valueOf(ionic, '.native-textarea', property)]));
    expect(wanted, 'what Ionic gives the textarea of an ion-textarea').toEqual({ 'white-space': 'pre-wrap', 'word-break': 'break-word' });
    expect(await computed('<div class="ep-text-as-textarea target">Hola, Lucía</div>', Object.keys(wanted))).toEqual(wanted);
  });
});

/** The styles Ionic gives its component in `file`, under its `dist/collection/components/`. */
function ionicStyles(file: string): string {
  const require = createRequire(import.meta.url);
  const vue = dirname(require.resolve('@ionic/vue/package.json'));
  const core = dirname(require.resolve('@ionic/core/package.json', { paths: [vue] }));
  return readFileSync(join(core, 'dist/collection/components', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
}

const ionicSelectStyles = (): string => ionicStyles('select/select.md.css');

describe('polish.css: the label of an empty outlined select ends before its arrow', () => {
  const label = 'ion-select.select-fill-outline.select-label-placement-floating:not(.label-floating)::part(label)';

  it('leaves out the width of the arrow and its gap, the ones Ionic keeps free beside the value', () => {
    const ionic = ionicSelectStyles();
    expect(ionic).toMatch(/\.select-icon \{\s*width: 0\.8125rem;/);
    expect(ionic).toMatch(/\.select-wrapper-inner \{\s*width: calc\(100% - 0\.8125rem - 4px\);/);
    expect(ionic).toContain('max-width: calc(100% - var(--padding-start) - var(--padding-end));');
    expect(valueOf(themeSheet('polish.css'), label, 'max-width')).toBe('calc(100% - var(--padding-start) - var(--padding-end) - 0.8125rem - 4px)');
  });
});
