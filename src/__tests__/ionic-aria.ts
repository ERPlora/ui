// The Ionic buttons hand every `aria-*` of their element to the button they draw inside once, as they load, and follow
// only a few afterwards. Both facts are read from Ionic's own sources, so an upgrade of Ionic moves this check with it.
import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { ATTR } from '../testing/a11y';

/** The ARIA states (WAI-ARIA 1.2): what changes while a screen is open. */
const STATES = new Set([
  'aria-busy',
  'aria-checked',
  'aria-current',
  'aria-disabled',
  'aria-expanded',
  'aria-hidden',
  'aria-invalid',
  'aria-pressed',
  'aria-selected',
]);

function ionicComponents(): string {
  const require = createRequire(import.meta.url);
  const vue = dirname(require.resolve('@ionic/vue/package.json'));
  return join(dirname(require.resolve('@ionic/core/package.json', { paths: [vue] })), 'dist', 'collection', 'components');
}

/** Each Ionic button that hands its ARIA over as it loads, with the `aria-*` it follows afterwards. */
export function ionicButtons(): Map<string, string[]> {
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

const pascal = (tag: string): string => tag.replace(/(?:^|-)([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** The ARIA states a template binds on an Ionic button that Ionic does not follow, as `<tag> :<state>`. */
export function staleAriaStates(source: string, buttons: Map<string, string[]>): string[] {
  const follows = new Map([...buttons].flatMap(([tag, aria]) => [[tag, aria] as const, [pascal(tag), aria] as const]));
  const tags = new RegExp(String.raw`<(${[...follows.keys()].join('|')})(?=[\s/>])((?:${ATTR})*)\s*/?>`, 'g');
  return [...source.matchAll(tags)].flatMap(([, tag, attributes]) =>
    [...attributes.matchAll(/\s(?::|v-bind:)(aria-[a-z]+)\b/g)]
      .map(([, aria]) => aria)
      .filter((aria) => STATES.has(aria) && !follows.get(tag)?.includes(aria))
      .map((aria) => `${tag} :${aria}`),
  );
}
