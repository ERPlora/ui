// The Ionic buttons hand the `aria-*` of their element to the button they draw inside once, as they load, and follow
// only a few afterwards. Most hand over every one (`ion-button` then follows its name, `aria-checked` and `aria-pressed`;
// the back, menu and floating buttons, none); an item, a card, a segment button and a tab button hand over only their
// name and never read it again. Both facts are read from Ionic's own sources, so an upgrade of Ionic moves this check
// with it. Node only: it reads the disk.
import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { ATTR } from './a11y';

function ionicComponents(): string {
  const require = createRequire(import.meta.url);
  const vue = dirname(require.resolve('@ionic/vue/package.json'));
  return join(dirname(require.resolve('@ionic/core/package.json', { paths: [vue] })), 'dist', 'collection', 'components');
}

/** What an Ionic button hands to the one it draws inside as it loads, every `aria-*` or only those named, and the
 *  `aria-*` it follows afterwards. */
export interface IonicButton {
  hands: 'every' | string[];
  follows: string[];
}

/** The Ionic elements that draw a native button or link inside: the buttons, and an item or a card that is one. */
const BUTTONS = ['*button', 'item', 'card'];

function handed(source: string): IonicButton['hands'] {
  if (source.includes('inheritAriaAttributes(this.el')) return 'every';
  const named = /inheritAttributes\(this\.el, \[([^\]]*)\]\)/.exec(source)?.[1] ?? '';
  return [...named.matchAll(/'(aria-[a-z]+)'/g)].map(([, aria]) => aria);
}

function readIonicButtons(): Map<string, IonicButton> {
  const root = ionicComponents();
  const buttons = new Map<string, IonicButton>();
  for (const name of globSync(BUTTONS, { cwd: root })) {
    const source = readFileSync(join(root, name, `${name}.js`), 'utf8');
    const hands = handed(source);
    if (hands !== 'every' && hands.length === 0) continue;
    const watchers = /static get watchers\(\) \{\s*return (\[[\s\S]*?\]);/.exec(source)?.[1] ?? '';
    const follows = [...watchers.matchAll(/"propName": "(aria-[a-z]+)"/g)].map(([, aria]) => aria).sort();
    buttons.set(`ion-${name}`, { hands, follows });
  }
  return buttons;
}

let read: Map<string, IonicButton> | undefined;

/** Each Ionic button that hands ARIA over as it loads, with what it hands and what it follows afterwards. */
export function ionicButtons(): Map<string, IonicButton> {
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
  const byTag = new Map([...buttons].flatMap(([tag, button]) => [[tag, button] as const, [pascal(tag), button] as const]));
  const keepsFirst = (tag: string, aria: string): boolean => {
    const button = byTag.get(tag);
    return !!button && (button.hands === 'every' || button.hands.includes(aria)) && !button.follows.includes(aria);
  };
  const tags = new RegExp(String.raw`<(${[...byTag.keys()].join('|')})(?=[\s/>])((?:${ATTR})*)\s*/?>`, 'g');
  return [...source.matchAll(tags)].flatMap(({ 1: tag, 2: attributes, index }) => {
    const line = source.slice(0, index).split('\n').length;
    return [...attributes.matchAll(/\s(?::|v-bind:)(aria-[a-z]+)\b/g)]
      .map(([, aria]) => aria)
      .filter((aria) => keepsFirst(tag, aria))
      .map((aria) => ({ line, tag, aria }));
  });
}
