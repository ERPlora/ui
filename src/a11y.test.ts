// The templates of this package paint `ion-icon` directly, so every one they write must be decorative
// (`aria-hidden="true"`) or named, and a button that is only its icon carries its name and its title. These scans cover
// the ones a render test does not reach (busy, gap, menu…).
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { bareIonIcons, untitledIconButtons } from './testing/a11y';
import { staleIonicAria } from './testing/ionicAria';

const SRC = dirname(fileURLToPath(import.meta.url));

/** What `find` reports in each template, as `<file>: <tag>`. */
function reported(find: (source: string) => string[]): string[] {
  const files = globSync('**/*.vue', { cwd: SRC });
  expect(files.length).toBeGreaterThan(10);
  return files.flatMap((file) =>
    find(readFileSync(join(SRC, file), 'utf8')).map((tag) => `${relative(SRC, join(SRC, file))}: ${tag.replace(/\s+/g, ' ')}`),
  );
}

describe('accessible names in the templates of @erplora/ui', () => {
  it('every <ion-icon> is aria-hidden or named', () => {
    expect(reported(bareIonIcons)).toEqual([]);
  });

  it('every button that is only its icon carries its name and its title', () => {
    expect(reported(untitledIconButtons)).toEqual([]);
  });
});

describe('accessible names and states in the templates of @erplora/ui', () => {
  it('no Ionic button binds an aria-* Ionic only hands to its inner button once: it goes through v-native-aria', () => {
    expect(reported((source) => staleIonicAria(source).map(({ line, tag, aria }) => `${line}: <${tag} :${aria}>`))).toEqual([]);
  });
});
