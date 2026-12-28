// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { readRepoFile, versionedFiles } from './__tests__/repo-files';

// No box of the library takes its width from the screen. The interface size of «My profile» is a zoom on <html> that a
// viewport unit does not take off: at 120 % a panel of `100vw` is a fifth wider than the phone, and what it holds is cut
// by the side. A percentage of what holds the box does take it off. The window of an `ion-modal` may say `vw`: Ionic
// lays it out in a flex box as wide as the page, which shrinks it to fit.

const BY_WHAT_HOLDS_IT = 'give the box a percentage of what holds it (`width: min(420px, 100%)`), never of the screen (`vw`, `dvw`, `svw`…)';

const WIDTH = /(?<![\w-])(?:--)?(?:min-)?(?:width|inline-size)\s*:\s*([^;{}<>]*)/gi;
const SCREEN_UNIT = /\d(?:[dls]?(?:vw|vi|vmin|vmax))(?![\w-])/i;

/** `text` with its block comments blanked, line breaks kept: what a comment says about `vw` is no style. */
function withoutComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

/** The selector of the rule that holds the declaration at `index` of `style`. */
function selectorAt(style: string, index: number): string {
  const before = style.slice(0, style.lastIndexOf('{', index));
  return before.slice(Math.max(before.lastIndexOf('}'), before.lastIndexOf('{'), before.lastIndexOf('>')) + 1);
}

/** The lines of a stylesheet or a component (`name`, a `.css` or a `.vue`) that give a width in a unit of the screen to
 *  anything but the window of an `ion-modal`. */
function screenWidths(text: string, name: string): number[] {
  if (!name.endsWith('.css') && !name.endsWith('.vue')) return [];
  const style = withoutComments(text);
  return [...style.matchAll(WIDTH)]
    .filter((match) => SCREEN_UNIT.test(match[1]) && !/\bion-modal\b/.test(selectorAt(style, match.index)))
    .map((match) => style.slice(0, match.index).split('\n').length);
}

describe('guardrail: no box of the library takes its width from the screen', () => {
  it('tells a width of the screen from a cap, another property, a comment and the window of an ion-modal', () => {
    const planted = [
      '<template>',
      '  <div style="width: 50vw">',
      '</template>',
      '<style scoped>',
      '.panel { width: min(420px, 100vw); }',
      '.popover {',
      '  --width: clamp(296px, calc(100vw - 64px), 350px);',
      '}',
      '.logical { inline-size: 90dvw; min-width: 80vw; }',
      '@media (min-width: 768px) {',
      '  .wide { width: 30vw; }',
      '}',
      'ion-modal.window { --width: min(440px, 100vw); }',
      '.fine { width: min(420px, 100%); max-width: 50vw; --panel-width: 30vw; font-size: 4vw; }',
      '/* never `width: 100vw` */',
      '</style>',
    ].join('\n');
    expect(screenWidths(planted, 'Planted.vue')).toEqual([2, 5, 7, 9, 9, 11]);
    expect(screenWidths('.panel {\n  width: 100vw;\n}', 'panel.css')).toEqual([2]);
    expect(screenWidths("const style = { width: '100vw' };", 'style.ts')).toEqual([]);
  });

  it('none is left in the components, the shell or its theme', () => {
    const found = versionedFiles()
      .filter((path) => path.startsWith('src/') && !path.includes('/__tests__/'))
      .flatMap((path) => screenWidths(readRepoFile(path) ?? '', path).map((line) => `${path}:${line}`));
    expect(found, BY_WHAT_HOLDS_IT).toEqual([]);
  });
});
