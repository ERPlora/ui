// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { foundInTheLibrary, withoutComments } from './__tests__/screen-units';

// Where a text may break is said once, in `src/shell/theme/text.css`. Written component by component, a short label came
// out split («Customer» over «s») wherever its box was narrower than its longest word, and each window was mended alone.

const SAID_ONCE =
  'let the text inherit the common rule, or give its element a class of src/shell/theme/text.css (`ep-text-words`, `ep-text-whole`, `ep-text-one-line`, `ep-text-two-lines`)';

const COMMON = 'src/shell/theme/text.css';

/** Files that still say it themselves, each for its reason. This list only shrinks. */
const OF_THEIR_OWN: Record<string, string> = {
  'src/components/Assistant/AssistantMarkdown.vue': 'the columns of a table the model writes give way by breaking running text',
  'src/shell/theme/order-board.css': 'the dish and station columns of the kitchen totals give way so the quantities stay in sight',
  'src/components/DataTable/DataTableCell.vue': 'the table measures its own columns and words',
  'src/components/DataTable/DataTableChildRow.vue': 'the table measures its own columns and words',
  'src/components/DataTable/DataTableColumnsModal.vue': 'the table measures its own columns and words',
  'src/components/DataTable/DataTableIdentity.vue': 'the table measures its own columns and words',
  'src/components/DataTable/DataTableRow.vue': 'the table measures its own columns and words',
  'src/components/DataTable/DataTableTags.vue': 'the table measures its own columns and words',
};

const PROPERTY = /(?<![\w-])(?:overflow-wrap|word-wrap|word-break|line-break|overflowWrap|wordWrap|wordBreak|lineBreak)['"]?\s*:/g;
/** Tailwind's own names for the same properties, in a `class`. */
const UTILITY = /(?<=class="[^"]*)(?<![\w-])(?:break-(?:all|words|keep|normal)|wrap-(?:anywhere|break-word|normal))(?![\w-])/g;

/** The lines of a stylesheet or a component that say where a text may break. */
function saysWhereToBreak(text: string, name: string): number[] {
  if (!name.endsWith('.css') && !name.endsWith('.vue')) return [];
  const source = withoutComments(text);
  const lines = [...source.matchAll(PROPERTY), ...source.matchAll(UTILITY)].map((match) => source.slice(0, match.index).split('\n').length);
  return [...new Set(lines)].sort((a, b) => a - b);
}

describe('guardrail: where a text may break is said once, in the common sheet', () => {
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

  const found = foundInTheLibrary(saysWhereToBreak);
  const files = new Set(found.map((at) => at.replace(/:\d+$/, '')));

  it('the common sheet says it', () => {
    expect([...files]).toContain(COMMON);
  });

  it('no other file of the library does, but the ones with a reason', () => {
    expect(found.filter((at) => !at.startsWith(`${COMMON}:`) && !(at.replace(/:\d+$/, '') in OF_THEIR_OWN)), SAID_ONCE).toEqual([]);
  });

  it('a file that no longer says it leaves the list', () => {
    expect(Object.keys(OF_THEIR_OWN).filter((path) => !files.has(path))).toEqual([]);
  });
});
