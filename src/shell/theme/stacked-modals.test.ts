// A window opened over another one, read in a happy-dom window with every stylesheet the shell loads, Ionic's and the
// theme's, in the order createShell.ts imports them: the order decides between two rules of the same weight.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHELL = join(HERE, '..');
const UI = join(SHELL, '../..');

const SHEETS = [...readFileSync(join(SHELL, 'createShell.ts'), 'utf8').matchAll(/^import '([^']+\.css)';$/gm)].map(([, sheet]) =>
  readFileSync(sheet.startsWith('./') ? join(SHELL, sheet) : join(UI, 'node_modules', sheet), 'utf8'),
);

/** `--backdrop-opacity` and `--box-shadow` of the modal marked `front`, with the theme's `--ep-shadow-modal`. */
async function look(modals: string, dark = false) {
  const win = new Window({ width: 1440, height: 900 });
  if (dark) win.document.documentElement.classList.add('ion-palette-dark');
  win.document.head.innerHTML = SHEETS.map((css) => `<style>${css}</style>`).join('');
  win.document.body.innerHTML = `<ion-app>${modals}</ion-app>`;
  const front = win.document.querySelector('[data-testid=front]');
  if (!front) throw new Error('no front modal');
  const style = win.getComputedStyle(front);
  const read = {
    backdrop: style.getPropertyValue('--backdrop-opacity').trim(),
    shadow: style.getPropertyValue('--box-shadow').trim(),
    modalShadow: win.getComputedStyle(win.document.documentElement).getPropertyValue('--ep-shadow-modal').trim(),
  };
  await win.happyDOM.close();
  return read;
}

const OPEN = '<ion-modal class="ios modal-default show-modal"></ion-modal>';
/** A window of no piece in particular, presented after whatever comes before it. */
const front = (kind = 'modal-default', style = '') =>
  `<ion-modal class="some-window ios ${kind} show-modal" data-testid="front" style="${style}"></ion-modal>`;

describe('a window opened over another one', () => {
  it.each([false, true])('dims what is behind as a lone window does and stands apart with the modal shadow (dark: %s)', async (dark) => {
    const { backdrop, shadow, modalShadow } = await look(OPEN + front(), dark);
    expect(backdrop).toBe('0.4');
    expect(modalShadow).not.toBe('');
    expect(shadow).toBe(modalShadow);
  });

  it('over two open windows too', async () => {
    expect((await look(OPEN + OPEN + front())).backdrop).toBe('0.4');
  });

  it('keeps the backdrop it picks for itself with `--ion-backdrop-opacity`, the one Ionic gives it alone', async () => {
    expect((await look(OPEN + front('modal-default', '--ion-backdrop-opacity: 0.12'))).backdrop).toBe('0.12');
  });

  it('alone, a window is left to Ionic', async () => {
    expect(await look(front())).toMatchObject({ backdrop: '', shadow: '' });
  });

  it('a sheet over another is left to Ionic, which fades its backdrop with the sheet', async () => {
    expect(await look(OPEN + front('modal-sheet'))).toMatchObject({ backdrop: '', shadow: '' });
  });
});

// Ionic's lone window reads `--ion-backdrop-opacity`, and so does a window over another one. A piece that declares
// `--backdrop-opacity` itself keeps it alone but loses it over another window, where a heavier rule speaks.
describe('the windows of the library', () => {
  const SOURCES = join(UI, 'src');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === '__tests__' ? [] : files(path);
      return /\.(vue|css)$/.test(entry.name) ? [path] : [];
    });

  it('pick their own backdrop with `--ion-backdrop-opacity`, never with `--backdrop-opacity`', () => {
    const own = files(SOURCES)
      .filter((path) => path !== join(HERE, 'stacked-modals.css'))
      .filter((path) => /--backdrop-opacity\s*:/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SOURCES, path));
    expect(own).toEqual([]);
  });
});
