// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { saysWhereToBreak, withoutComments } from './textWrapping';

describe('saysWhereToBreak: the lines of a stylesheet or a component that say where a text may break', () => {
  it('finds the property in a stylesheet, a component or a style binding, and Tailwind’s names for it, and nothing else', () => {
    const planted = [
      '<template>',
      '  <p class="mt-2 break-all">',
      '  <p class="wrap-anywhere">',
      "  <p :style=\"{ overflowWrap: 'anywhere' }\">",
      '  <p style="word-break: break-all">',
      '  <p class="ep-text-words no-line-break-here">',
      '</template>',
      '<style scoped>',
      '.a { overflow-wrap: anywhere; }',
      '.b {',
      '  word-break: normal;',
      '  line-break: anywhere;',
      '}',
      '/* overflow-wrap: anywhere */',
      '.c { white-space: normal; break-inside: avoid; }',
      '</style>',
    ].join('\n');
    expect(saysWhereToBreak(planted, 'Planted.vue')).toEqual([2, 3, 4, 5, 9, 11, 12]);
    expect(saysWhereToBreak('.a {\n  word-wrap: break-word;\n}', 'a.css')).toEqual([2]);
    expect(saysWhereToBreak("const rule = 'overflow-wrap: normal';", 'a.ts')).toEqual([]);
  });
});

describe('withoutComments', () => {
  it('blanks the block comments and keeps every line where it was', () => {
    expect(withoutComments('a /* x\ny */ b')).toBe('a     \n     b');
  });
});
