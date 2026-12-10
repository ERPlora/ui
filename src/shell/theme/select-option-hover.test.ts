// happy-dom applies no CSS, so the hover colour of a dropdown's option is worked out from the rules that match it:
// Ionic's own, read from the chunk @ionic/vue loads, and the theme's.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { outweighs, rules, specificity, themeSheet, valueOf, type Rule } from './__tests__/sheetRules';

const polish = rules(themeSheet('polish.css'));
const HOVER = '--background-hover';

/** The rules Ionic ships for the options of a select popover that style a chosen one. */
function ionicChosenOptionRules(): Rule[] {
  const require = createRequire(import.meta.url);
  const vue = dirname(require.resolve('@ionic/vue/package.json'));
  const components = join(dirname(require.resolve('@ionic/core/package.json', { paths: [vue] })), 'components');
  const entry = readFileSync(join(components, 'ion-select-popover.js'), 'utf8');
  const chunk = /from"\.\/(p-[\w-]+\.js)"/.exec(entry)?.[1];
  expect(chunk, 'ion-select-popover.js imports the popover from a chunk').toBeDefined();
  const source = readFileSync(join(components, chunk as string), 'utf8');
  return [...source.matchAll(/(\.item-checkbox-checked[^{}"]*)\{([^{}]*)\}/g)].map((m) => ({ selectors: [m[1]], body: m[2] }));
}

const ionic = ionicChosenOptionRules();

/** An option of a select popover laid out as Ionic does it, in `mode`; `chosen` marks its checkbox. */
function option(mode: string, chosen: boolean): Element {
  document.body.innerHTML = `
    <ion-popover class="select-popover ${mode}">
      <ion-select-popover class="${mode}">
        <ion-list>
          <ion-item class="${chosen ? 'item-checkbox-checked ' : ''}sc-ion-select-popover-${mode} ${mode}"></ion-item>
        </ion-list>
      </ion-select-popover>
    </ion-popover>`;
  return document.querySelector('ion-item') as Element;
}

/** The last value a rule's body gives the hover colour. */
const hoverIn = (body: string): string | undefined =>
  [...body.matchAll(new RegExp(`(?:^|;)\\s*${HOVER}\\s*:\\s*([^;]+)`, 'g'))].at(-1)?.[1].trim();

/** The hover colour that wins on `element`: the heaviest matching selector; on a tie Ionic's, whose sheet may load last. */
function hoverOn(element: Element): string | undefined {
  let winner: { weight: [number, number]; value: string } | undefined;
  for (const rule of [...polish, ...ionic]) {
    const value = hoverIn(rule.body);
    if (value === undefined) continue;
    for (const selector of rule.selectors.filter((candidate) => element.matches(candidate))) {
      const weight = specificity(selector);
      if (!winner || !outweighs(winner.weight, weight)) winner = { weight, value };
    }
  }
  return winner?.value;
}

/** The modes whose chosen options Ionic styles on their own. */
const STYLED_MODES = [...new Set(ionic.flatMap((rule) => rule.selectors.flatMap((s) => /sc-ion-select-popover-(\w+)/.exec(s)?.[1] ?? [])))];

afterEach(() => {
  document.body.innerHTML = '';
});

describe('polish.css: hovering an option of a dropdown', () => {
  it('reads what Ionic does to a chosen option: its hover becomes the text colour', () => {
    expect(STYLED_MODES).toContain('md');
    const hovering = ionic.filter((candidate) => candidate.body.includes(HOVER));
    expect(hovering.length).toBeGreaterThan(0);
    for (const rule of hovering) {
      expect(rule.body).toContain(`${HOVER}:var(--ion-item-color, var(--ion-text-color, #000))`);
    }
  });

  it('every row of a list hovers in the soft grey of the theme, at full strength', () => {
    expect(valueOf(themeSheet('polish.css'), 'ion-item', HOVER)).toBe('var(--ion-color-step-50)');
    expect(valueOf(themeSheet('polish.css'), 'ion-item', '--background-hover-opacity')).toBe('1');
  });

  it('a chosen option hovers in the same soft grey as one that is not, in every mode Ionic styles', () => {
    for (const mode of ['ios', ...STYLED_MODES]) {
      expect(hoverOn(option(mode, false)), `${mode}, not chosen`).toBe('var(--ion-color-step-50)');
      expect(hoverOn(option(mode, true)), `${mode}, chosen`).toBe('var(--ion-color-step-50)');
    }
  });
});
