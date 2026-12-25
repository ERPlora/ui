// @vitest-environment node
// A figure a person types in a field of the library (a quantity, minutes, a count) is read by the readers of
// `DecimalInput` and `MoneyInput`, which know the thousands of the page's language: «1.000» in Spanish is a thousand.
// A field that reads it its own way (a comma turned into a point, its own pattern of digits, `parseInt` or
// `parseFloat`) reads «1.000» as 1 and saves another number without a word. A whole-number box is sent with
// `serverWhole`, or hands its text to the part that sends it with `serverWhole`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('.', import.meta.url));

/** The readers of a typed figure. */
const READERS = ['components/DecimalInput/decimal.ts', 'components/DecimalInput/figure.ts', 'components/MoneyInput/money.ts'];

/** Why each other file that reads digits its own way reads no figure a person typed. */
const NOT_TYPED: Record<string, string> = {
  'components/Assistant/card.ts': 'a key of an object the server writes',
  'components/DataTable/columnRem.ts': 'a CSS length the browser computes',
  'components/DataTable/toolsFit.ts': 'a CSS length the browser computes',
  'components/DataTable/useCellsWidth.ts': 'a CSS length the browser computes',
  'sdk/sse-parser.ts': 'the id and the retry of an event the server writes',
  'shell/boot/popover-room.ts': 'a CSS length the browser computes',
};

/** The boxes of a figure that still read it their own way, and what they get wrong. */
const STILL_OWN: Record<string, string> = {
  'components/DataTable/model.ts': 'the ends of a range filter on an amount, read with a comma turned into a point',
  'components/DataTable/useFilterControls.ts': 'the ends of a range filter on whole numbers, sent with the reader of a single mark',
};

/** The whole-number boxes that hand their text on, and the parts that send it. */
const HANDED_ON: Record<string, string[]> = {
  // Its `v-model` is the text as typed: the page sends it with `serverWhole`.
  'components/DecimalInput/DecimalInput.vue': [],
  'components/FormModal/SettingsNumberField.vue': ['components/FormModal/settingsForm.ts'],
};

const COMMA_TO_POINT = /\.replace(?:All)?\([^()]*,\s*'\.'\)/;
const OWN_DIGITS = /\/\^-?\\d\+(?:\$|\(\?:)/;
const PARSED = /\bparse(?:Int|Float)\(/;
const WHOLE_BOX = /inputmode[^\n]*['"]numeric['"]/;
const SENT_WHOLE = /\bserverWhole\(/;

const readsOwnWay = (source: string): boolean => [COMMA_TO_POINT, OWN_DIGITS, PARSED].some((pattern) => pattern.test(source));

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ['__tests__', 'testing'].includes(entry.name) ? [] : sources(path);
    const code = entry.name.endsWith('.vue') || (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.d.ts'));
    return code ? [path] : [];
  });
}

const SOURCES = new Map(sources(SRC).map((file) => [relative(SRC, file).split('\\').join('/'), readFileSync(file, 'utf8')]));
const filesWhere = (holds: (source: string) => boolean): string[] => [...SOURCES].filter(([, source]) => holds(source)).map(([file]) => file).sort();

describe('a figure a person types in a field of the library', () => {
  it('is read by the readers of DecimalInput and MoneyInput, never its own way', () => {
    const own = filesWhere(readsOwnWay).filter((file) => !(file in STILL_OWN));
    expect(own).toEqual([...READERS, ...Object.keys(NOT_TYPED)].sort());
  });

  it('in a whole-number box, is sent with serverWhole, which reads «1.000» in Spanish as a thousand', () => {
    const boxes = filesWhere((source) => WHOLE_BOX.test(source));
    const byHand = boxes.filter((file) => !(file in HANDED_ON) && !(file in STILL_OWN) && !SENT_WHOLE.test(SOURCES.get(file) ?? ''));
    expect(byHand).toEqual([]);
    expect(Object.keys(HANDED_ON).filter((box) => !boxes.includes(box))).toEqual([]);
    expect(Object.values(HANDED_ON).flat().filter((part) => !SENT_WHOLE.test(SOURCES.get(part) ?? ''))).toEqual([]);
  });

  it('the lists name files that are there and still need their place', () => {
    const named = [...READERS, ...Object.keys(NOT_TYPED), ...Object.keys(STILL_OWN), ...Object.keys(HANDED_ON)];
    expect(named.filter((file) => !SOURCES.has(file))).toEqual([]);
    expect(Object.keys(NOT_TYPED).filter((file) => !readsOwnWay(SOURCES.get(file) ?? ''))).toEqual([]);
  });

  it('the checks see what they look for', () => {
    const planted = [
      "typed.trim().replace(separator.value, '.').replace(',', '.')",
      "text.replace(/,/g, '.')",
      'const WHOLE_NUMBER = /^\\d+$/;',
      'props.decimals ? /^\\d+(?:\\.\\d+)?$/ : /^\\d+$/',
      'parseInt(text, 10)',
      'parseFloat(text)',
      "String(value).replace('.', separator.value)",
      'const DAY = /^\\d{4}-\\d{2}-\\d{2}$/;',
      'Number(props.quantity)',
    ];
    expect(planted.map(readsOwnWay)).toEqual([true, true, true, true, true, true, false, false, false]);
    const boxes = ["inputmode: whole ? 'numeric' : 'decimal'", ':inputmode="decimals ? \'decimal\' : \'numeric\'"', 'inputmode="decimal"', "{ day: 'numeric' }"];
    expect(boxes.map((source) => WHOLE_BOX.test(source))).toEqual([true, true, false, false]);
  });
});
