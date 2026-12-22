// The Ionic buttons hand every `aria-*` of their element to the button they draw inside once, as they load, and follow
// only a few afterwards (`ion-button`: its name, `aria-checked` and `aria-pressed`; the back, menu and floating
// buttons: none, not even their name). Both facts are read from Ionic's own sources, so an upgrade of Ionic moves this
// check with it. Node only: it reads the disk.
import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { ATTR } from './a11y';

function ionicComponents(): string {
  const require = createRequire(import.meta.url);
  const vue = dirname(require.resolve('@ionic/vue/package.json'));
  return join(dirname(require.resolve('@ionic/core/package.json', { paths: [vue] })), 'dist', 'collection', 'components');
}

function readIonicButtons(): Map<string, string[]> {
  const root = ionicComponents();
  const buttons = new Map<string, string[]>();
  for (const name of globSync('*button', { cwd: root })) {
    const source = readFileSync(join(root, name, `${name}.js`), 'utf8');
    if (!source.includes('inheritAriaAttributes(this.el')) continue;
    const watchers = /static get watchers\(\) \{\s*return (\[[\s\S]*?\]);/.exec(source)?.[1] ?? '';
    buttons.set(`ion-${name}`, [...watchers.matchAll(/"propName": "(aria-[a-z]+)"/g)].map(([, aria]) => aria).sort());
  }
  return buttons;
}

let read: Map<string, string[]> | undefined;

/** Each Ionic button that hands its ARIA over as it loads, with the `aria-*` it follows afterwards. */
export function ionicButtons(): Map<string, string[]> {
  read ??= readIonicButtons();
  return read;
}

/** An `aria-*` a template binds on an Ionic button that keeps the first value it gets. */
export interface StaleIonicAria {
  /** The line of the source the tag starts at. */
  line: number;
  tag: string;
  aria: string;
}

const pascal = (tag: string): string => tag.replace(/(?:^|-)([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** The `aria-*` a template binds on an Ionic button that Ionic does not follow: a bound value changes, and the button a
 *  screen reader announces keeps the first one. They go through `v-native-aria`; a fixed one is written as it is. */
export function staleIonicAria(source: string, buttons = ionicButtons()): StaleIonicAria[] {
  const follows = new Map([...buttons].flatMap(([tag, aria]) => [[tag, aria] as const, [pascal(tag), aria] as const]));
  const tags = new RegExp(String.raw`<(${[...follows.keys()].join('|')})(?=[\s/>])((?:${ATTR})*)\s*/?>`, 'g');
  return [...source.matchAll(tags)].flatMap(({ 1: tag, 2: attributes, index }) => {
    const line = source.slice(0, index).split('\n').length;
    return [...attributes.matchAll(/\s(?::|v-bind:)(aria-[a-z]+)\b/g)]
      .map(([, aria]) => aria)
      .filter((aria) => !follows.get(tag)?.includes(aria))
      .map((aria) => ({ line, tag, aria }));
  });
}
