// @vitest-environment node
// No field of the library is a number field: on an Android device in English, a number field drops the comma a
// person types in Spanish, so «5,2» becomes 52 and «1,5» becomes 15 without a word. A figure is typed in a text field
// with the right keyboard: `DecimalInput` (with `whole` for a whole number), `MoneyInput` or `SettingsNumberField`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('.', import.meta.url));

/** A field written as a number field: in a template (`type="number"`, `:type="'number'"`) or as the attributes a
 *  script binds to one (`type: 'number'`). */
const NUMBER_FIELD = /\btype=["']number["']|:type="'number'"|\btype:\s*["']number["']/;

/** The lines of `text` that write a number field. */
export function numberFieldLines(text: string): number[] {
  return text.split('\n').flatMap((line, index) => (NUMBER_FIELD.test(line) ? [index + 1] : []));
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path);
    const code = entry.name.endsWith('.vue') || (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.d.ts'));
    return code ? [path] : [];
  });
}

describe('no field of the library is a number field', () => {
  it('finds a number field however it is written, and nothing else', () => {
    const planted = [
      '<ion-input type="number" />',
      "<IonInput :type=\"'number'\" />",
      "  return { type: 'number', inputmode: 'decimal' };",
      '<ion-input type="text" inputmode="decimal" />',
      "<DecimalInput whole />",
      "const kind: 'number' | 'text' = 'text';",
    ].join('\n');
    expect(numberFieldLines(planted)).toEqual([1, 2, 3]);
  });

  it('no source of the library writes one', () => {
    const found = sources(SRC).flatMap((file) => numberFieldLines(readFileSync(file, 'utf8')).map((line) => `${relative(SRC, file)}:${line}`));
    expect(found, 'type the figure in DecimalInput (`whole` for a whole number), MoneyInput or SettingsNumberField').toEqual([]);
  });
});
