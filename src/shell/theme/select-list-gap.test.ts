// happy-dom lays nothing out, so the gap is read from the rules: the theme's, and the hooks Ionic gives it in the
// popover chunk @ionic/vue loads.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { themeSheet, valueOf } from './__tests__/sheetRules';

/** The source of Ionic's popover, where it places the list. */
function ionicPopoverSource(): string {
  const require = createRequire(import.meta.url);
  const vue = dirname(require.resolve('@ionic/vue/package.json'));
  const components = join(dirname(require.resolve('@ionic/core/package.json', { paths: [vue] })), 'components');
  const entry = readFileSync(join(components, 'ion-popover.js'), 'utf8');
  const chunk = /from"\.\/(p-[\w-]+\.js)"/.exec(entry)?.[1];
  expect(chunk, 'ion-popover.js imports the popover from a chunk').toBeDefined();
  return readFileSync(join(components, chunk as string), 'utf8');
}

describe('polish.css: a dropdown list opened over its field', () => {
  it('reads that Ionic marks a list it opens over its field and moves the list by --offset-y', () => {
    const source = ionicPopoverSource();
    expect(source).toContain('classList.add("popover-bottom")');
    expect(source).toMatch(/"top",`calc\(\$\{\w+\} \+ var\(--offset-y, 0\)\)`/);
  });

  it('stands off the field as far as Combo does, so the floating label on the field\'s top border stays readable', () => {
    expect(valueOf(themeSheet('polish.css'), 'ion-popover.select-popover.popover-bottom', '--offset-y')).toBe('-9px');
  });
});
