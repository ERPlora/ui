// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { foundInTheLibrary } from './__tests__/screen-units';
import { withoutComments } from './testing/textWrapping';

// No box of the library takes its width from the screen. The interface size of «My profile» is a zoom on <html> that a
// viewport unit does not take off: at 120 % a panel of `100vw` is a fifth wider than the phone, and what it holds is cut
// by the side. A percentage of what holds the box does take it off. The window of an `ion-modal` and the value of an
// `ion-item`'s row may say `vw`: Ionic lays them out in a flex box, which keeps them within the page and the row.

const BY_WHAT_HOLDS_IT = 'give the box a percentage of what holds it (`width: min(420px, 100%)`), never of the screen (`vw`, `dvw`, `svw`…)';

const WIDTH = /(?<![\w-])(?:--)?(?:m(?:in|ax)-?)?(?:width|inline-?size)\s*:\s*([^;{}<>]*)/gi;
const SCREEN_UNIT = /\d(?:[dls]?(?:vw|vi|vmin|vmax))(?![\w-])/i;

/** The selector of the rule that holds the declaration at `index` of `style`; none for a `style="…"` of a template. */
function selectorAt(style: string, index: number): string {
  const before = style.slice(0, Math.max(0, style.lastIndexOf('{', index)));
  const selector = before.slice(Math.max(before.lastIndexOf('}'), before.lastIndexOf('{')) + 1).replace(/^[^]*<style[^>]*>/, '');
  return selector.includes('<') ? '' : selector;
}

/** Whether every selector of the rule is the window of an `ion-modal` itself, not what it holds, or a part of an `ion-item`'s row. */
function keptByIonic(selector: string): boolean {
  return selector.split(',').every((one) => /(?:^|[\s>(])ion-modal(?![\w-])[^\s>]*$|\bion-item(?![\w-])/.test(one.trim()));
}

/** The lines of a stylesheet or a component (`name`, a `.css` or a `.vue`) that give a width or a width cap in a unit of
 *  the screen to anything but the window of an `ion-modal` and the value of an `ion-item`'s row. */
function screenWidths(text: string, name: string): number[] {
  if (!name.endsWith('.css') && !name.endsWith('.vue')) return [];
  const style = withoutComments(text);
  return [...style.matchAll(WIDTH)]
    .filter((match) => SCREEN_UNIT.test(match[1]) && !keptByIonic(selectorAt(style, match.index)))
    .map((match) => style.slice(0, match.index).split('\n').length);
}

describe('guardrail: no box of the library takes its width from the screen', () => {
  it('tells a width of the screen from another property, a comment and what Ionic keeps within the page', () => {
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
      '.notice { max-width: min(420px, calc(100vw - 24px)); }',
      'ion-item > ion-note { max-width: max(7rem, 50vw); }',
      '.fine { width: min(420px, 100%); max-width: 100%; --panel-width: 30vw; font-size: 4vw; }',
      '/* never `width: 100vw` */',
      'ion-modal.window::part(content) { width: 92vw; } ion-modal.window .inside { width: 100vw; }',
      "</style><p :style=\"{ maxWidth: '50vw' }\">",
      '</style>',
    ].join('\n');
    expect(screenWidths(planted, 'Planted.vue')).toEqual([2, 5, 7, 9, 9, 11, 14, 18, 19]);
    expect(screenWidths('.panel {\n  width: 100vw;\n}', 'panel.css')).toEqual([2]);
    expect(screenWidths("const style = { width: '100vw' };", 'style.ts')).toEqual([]);
  });

  it('none is left in the components, the shell or its theme', () => {
    expect(foundInTheLibrary(screenWidths), BY_WHAT_HOLDS_IT).toEqual([]);
  });
});
