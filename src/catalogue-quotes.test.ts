// English quotes a name with English quotation marks (“…”): the angle quotes «…» are Spanish's, and only the Spanish
// catalogues keep them. Read on every English catalogue of the library: the shell's, the SDK's and each component's.
import { describe, expect, it } from 'vitest';

type Messages = { [key: string]: string | Messages };

const ENGLISH = import.meta.glob<Messages>('./**/locales/en.json', { import: 'default', eager: true });

function flattened(messages: Messages, prefix = ''): [string, string][] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${prefix}${key}`, value] as [string, string]] : flattened(value, `${prefix}${key}.`),
  );
}

describe('every English catalogue of the library', () => {
  it('is read: the shell’s, the SDK’s and the components’', () => {
    const files = Object.keys(ENGLISH);
    expect(files).toContain('./shell/locales/en.json');
    expect(files).toContain('./sdk/locales/en.json');
    expect(files).toContain('./components/MoneyInput/locales/en.json');
    expect(files.length).toBeGreaterThan(15);
  });

  it('quotes with “…”, never the Spanish «…»', () => {
    const found = Object.entries(ENGLISH).flatMap(([file, messages]) =>
      flattened(messages)
        .filter(([, message]) => /[«»]/.test(message))
        .map(([key, message]) => `${file} › ${key}: ${message}`),
    );
    expect(found, found.join('\n')).toEqual([]);
  });
});
