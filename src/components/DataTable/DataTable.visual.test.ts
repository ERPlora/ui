// happy-dom does not lay out CSS, so this pins the rules and custom properties of the stylesheet that carry the
// look: a later CSS clean-up cannot silently change the table. The class names the template paints are pinned in
// DataTable.structure.test.ts.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ION_ICONS } from '../../shell/icons';
import { viewport } from './__tests__/harness';
import {
  actionsSource,
  cellSource,
  childRowSource,
  columnsModalSource,
  identitySource,
  pagerSource,
  panelSource,
  rowSource,
  selectionSource,
  stateSource,
  tableSource as source,
  tableViewSource,
  toolbarSource,
} from './__tests__/part-sources';
import infiniteSource from './DataTableInfinite.vue?raw';
import { DATA_TABLE_ICONS } from './model';

const HERE = dirname(fileURLToPath(import.meta.url));
const VARIABLES = readFileSync(join(HERE, '../../shell/theme/variables.css'), 'utf8');

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const PARTS = [source, tableViewSource, rowSource, cellSource, identitySource, childRowSource, columnsModalSource, toolbarSource, actionsSource, stateSource, infiniteSource, pagerSource, panelSource, selectionSource];
const STYLE = PARTS
  .map((input) => input.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '')
  .concat(['controls.css', 'action-tone.css'].map((sheet) => readFileSync(join(HERE, sheet), 'utf8'))).map(stripComments).join(' ').replace(/\s+/g, ' ');
/** The unscoped block: rules that must stay weaker than Ionic's own classes (a scoped copy carries Vue's attribute). */
const WEAK = stripComments([source, toolbarSource].map((input) => input.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '').join(' ')).replace(/\s+/g, ' ');
const TEMPLATE = PARTS.map((input) => input.match(/<template>([\s\S]*)<\/template>/)?.[1] ?? '').join('').replace(/<!--[\s\S]*?-->/g, '');

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Every value `variables.css` gives a custom property, in file order (light, then dark). */
const values = (name: string): string[] =>
  [...VARIABLES.matchAll(new RegExp(`${escape(name)}:\\s*([^;]+);`, 'g'))].map((m) => m[1].trim());
/** Body of the first rule whose selector list is exactly `selector` (outside or inside @media). */
function rule(selector: string, css = STYLE): string {
  const found = css.match(new RegExp(`(?:^|[}{;])\\s*${escape(selector)}\\s*\\{([^}]*)\\}`));
  if (!found) throw new Error(`no rule for «${selector}»`);
  return found[1].trim();
}
/** Text of every `@media <query> { … }` block from `from` on, in order: each part of the table may carry its own. */
function media(query: string, from = 0): string {
  const start = STYLE.indexOf(`@media ${query} {`, from);
  if (start === -1) throw new Error(`no @media ${query}`);
  for (let i = STYLE.indexOf('{', start), depth = 0; i < STYLE.length; i++) {
    if (STYLE[i] === '{') depth++;
    if (STYLE[i] === '}' && --depth === 0) return `${STYLE.slice(STYLE.indexOf('{', start) + 1, i)} ${STYLE.includes(`@media ${query} {`, i) ? media(query, i) : ''}`;
  }
  throw new Error('unbalanced @media');
}

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('the search box has a line of its own on a phone and on a tablet', () => {
  it('without the spacer, the search takes the whole line and the controls go to the next one, up to 1024 px', () => {
    expect(rule('.data-table__spacer', media('(max-width: 1024px)'))).toContain('display: none');
    expect(rule('.data-table__search', media('(max-width: 1024px)'))).toBe('flex-basis: 100%; max-width: none;');
    // Same weight as the search's own rule (`flex: 0 1 22rem`): it only wins written after it.
    const own = '@media (max-width: 1024px) { .data-table__search {';
    expect(STYLE.indexOf(own)).toBeGreaterThan(STYLE.indexOf('.data-table__search { flex: 0 1 22rem;'));
    // Beside a tablet's selects and buttons the search shrank to its 12rem minimum: a hint of 15 letters, cut.
    expect(STYLE).not.toContain('@media (min-width: 641px) and (max-width: 1024px) { .data-table__search');
  });
});

describe('icons', () => {
  it('every icon the chrome paints is baked into the shell (offline, under CSP), and the template names no other', () => {
    for (const name of Object.values(DATA_TABLE_ICONS)) expect(ION_ICONS, name).toHaveProperty(name);
    expect(TEMPLATE, 'icons go through DATA_TABLE_ICONS, never a literal name').not.toMatch(/<ion-icon[^>]*\sname=/);
  });
});

describe('our names only: no ok-* tags, classes or tokens', () => {
  it('no ok-* tag or class and no --ok-* token in the template or the stylesheet', () => {
    expect(TEMPLATE).not.toMatch(/<ok-|class="[^"]*\bok-|--ok-/);
    expect(`${STYLE} ${WEAK}`).not.toMatch(/--ok-|\.ok-|\bok-[a-z]/);
  });

  it('every token the stylesheet reads is its own, an --ion-*, or an --ep-* (theme value or fallback)', () => {
    const own = new Set([...STYLE.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const read = new Set([...`${STYLE} ${WEAK}`.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]));
    for (const token of read) {
      if (own.has(token) || token.startsWith('--ion-')) continue;
      expect(token.startsWith('--ep-'), token).toBe(true);
      // An --ep-* the theme defines is pinned by value below (the frame shadow); any other is read
      // with its fallback, so the look holds.
      if (!values(token).length) expect(STYLE, `${token} has no value in the theme: it needs its fallback`).not.toMatch(new RegExp(`var\\(${escape(token)}\\)`));
    }
  });
});

describe('tokens of the table (`.data-table`)', () => {
  it('declares the overridable vars with their fallback chains', () => {
    const root = rule('.data-table');
    for (const declaration of [
      '--background: var(--ion-card-background, var(--ion-background-color, #ffffff))',
      '--color: var(--ion-text-color, #1c1b17)',
      '--color-muted: var(--ion-color-medium, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.55))',
      '--border-color: var(--ion-color-step-150, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.12))',
      '--border-color-soft: var(--ion-color-step-100, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.07))',
      '--control-border: color-mix(in srgb, var(--color) 22%, transparent)',
      '--header-background: var(--ion-color-step-100, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.04))',
      '--row-hover: var(--ion-color-step-50, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.03))',
      '--primary: var(--ion-color-primary, #0091ce)',
      '--primary-contrast: var(--ion-color-primary-contrast, #ffffff)',
      "--font: var(--ion-font-family, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif)",
      'color: var(--color)',
      'font-family: var(--font)',
    ]) {
      expect(root, declaration).toContain(declaration);
    }
  });

  it('has the shell frame (shadow, clip) and a fixed 16px radius', () => {
    const root = rule('.data-table');
    expect(root).toContain('display: block');
    expect(root).toContain('box-shadow: var(--ep-shadow-sm)');
    expect(root).toContain('overflow: clip');
    expect(root).toContain('--border-radius: 16px');
    expect(root).not.toContain('border-radius: var');
    expect(rule('.data-table__surface')).toContain('border-radius: var(--border-radius)');
  });

  it('the frame shadow is --ep-shadow-sm, with its light and dark values', () => {
    expect(values('--ep-shadow-sm')).toEqual([
      '0 1px 3px rgba(17, 24, 39, 0.06), 0 1px 2px rgba(17, 24, 39, 0.04)',
      '0 1px 3px rgba(0, 0, 0, 0.5)',
    ]);
  });

  it('the touch floor keeps its fallback', () => {
    expect(STYLE).toContain('var(--ep-tap-min, 44px)');
  });
});

describe('the rules that carry the look', () => {
  it('the head stays on top of the rows as they scroll; the row buttons never shrink', () => {
    expect(rule('.data-table__head > th')).toMatch(/^position: sticky; top: 0; z-index: 2;/);
    expect(rule('.data-table__actions ion-button')).toMatch(/flex: 0 0 auto/);
    expect(rule('.data-table__actions')).not.toContain('flex-wrap');
  });

  it('what a cell holds scrolls under the head: each row cell is a stacking context of its own', () => {
    // Ionic's ion-toggle carries the head's own z-index (2) on its host and comes later in the page.
    expect(rule('.data-table__row > td, .data-table__row > th')).toContain('isolation: isolate');
  });

  it('a selected row and the current page out-rank :hover (Vue’s scope attribute raises :hover)', () => {
    expect(rule('.data-table__row.data-table__row--selected')).toContain('color-mix(in srgb, var(--primary) 10%, transparent)');
    expect(STYLE.indexOf('.data-table__row.data-table__row--selected')).toBeGreaterThan(STYLE.indexOf('.data-table__row:hover'));
    expect(rule('.data-table__page.data-table__page--current')).toContain('color: var(--primary)');
    expect(STYLE.indexOf('.data-table__page.data-table__page--current')).toBeGreaterThan(STYLE.indexOf('.data-table__page:hover'));
  });

  it('the hidden-but-named label, and the one-line clip a tap unfolds', () => {
    expect(rule('.data-table__sr-only')).toMatch(/position: absolute; width: 1px; height: 1px;.*clip-path: inset\(50%\)/);
    expect(rule('.data-table__text')).toMatch(/overflow: hidden; text-overflow: ellipsis; white-space: nowrap/);
    // After the clip, with the same weight, so the unfolded text wins.
    expect(rule('.data-table__text--unfolded')).toContain('white-space: normal');
    expect(STYLE.indexOf('.data-table__text--unfolded {')).toBeGreaterThan(STYLE.indexOf('.data-table__text {'));
  });

  it('clickable rows afford it', () => {
    expect(rule('.data-table__row--clickable')).toContain('cursor: pointer');
  });

  it('tap targets are at least 44px at every width', () => {
    expect(rule('.data-table__add-button')).toContain('min-height: 44px');
    expect(rule('.data-table__columns-button')).toMatch(/width: 44px; height: 44px/);
    expect(rule('.data-table__primary-button')).toContain('--background: var(--primary)');
    expect(rule('.data-table__page')).toMatch(/min-width: var\(--ep-tap-min, 44px\); height: var\(--ep-tap-min, 44px\)/);
    expect(rule('.data-table__actions ion-button')).toContain('min-width: 44px; min-height: 44px');
    // The row's arrow, «+N» and the column chooser's close button share the 44px target.
    expect(rule('.data-table__target')).toBe('min-width: 44px; min-height: 44px;');
    for (const [part, name] of [[rowSource, 'data-table__expand'], [tableViewSource, 'data-table__more-columns']]) {
      expect(part, name).toMatch(new RegExp(`class="${name} data-table__target"`));
    }
    expect(rule('.data-table__sort')).toContain('min-height: 44px');
    expect(rule('.data-table__pager-nav ion-button', media('(pointer: coarse), (max-width: 834px)'))).toContain('min-height: 44px');
    expect(rule('.data-table__empty ion-button, .data-table__error ion-button')).toContain('min-height: 44px');
  });

  it('a select the page puts in the `filters` or `toolbar` slot is boxed like the table’s own selects', () => {
    const own = rule('.data-table__page-size-select');
    const slotted = rule('.data-table__bar-main > :slotted(ion-select)');
    for (const declaration of [
      'min-height: 44px',
      'font-size: 13px',
      'background: var(--background)',
      'color: var(--color)',
      'border: 1px solid var(--control-border)',
      'border-radius: 10px',
    ]) {
      expect(own).toContain(declaration);
      expect(slotted).toContain(declaration);
    }
  });

  it('a page’s own empty notice with a narrower box sits in the middle of the table, not at its start', () => {
    expect(rule('.data-table__empty')).toContain('align-items: center');
  });

  it('a state taller than a table that fills its page scrolls inside it, from its top', () => {
    const states = rule('.data-table--fill .data-table__empty, .data-table--fill .data-table__error, .data-table--fill .data-table__loading');
    expect(states).toMatch(/min-height: 0; overflow: auto/);
    // A plain `center` would push the top of the notice above the box, where no scroll reaches it.
    expect(rule('.data-table__empty, .data-table__error, .data-table__loading')).toContain('justify-content: safe center');
  });

  it('fill stretches the states; on a phone the list grows with the page', () => {
    expect(rule('.data-table--fill')).toMatch(/display: flex; flex-direction: column; height: 100%; min-height: 0/);
    expect(rule('.data-table--fill .data-table__empty, .data-table--fill .data-table__error, .data-table--fill .data-table__loading')).toContain('flex: 1 1 auto');
    expect(rule('.data-table--fill .data-table__scroll')).toContain('overflow-y: auto');
    const phone = media('(max-width: 640px)');
    expect(rule('.data-table--fill .data-table__scroll', phone)).toBe('flex: 0 0 auto;');
    expect(rule('.data-table--fill.data-table--content-after', phone)).toContain('flex-shrink: 0 !important');
    // With nothing after it, a box at the container's height with `overflow: hidden` clips every row and
    // the pager below the fold and leaves the page nothing to scroll (measured in Chrome at 390px). On a
    // phone it grows with its rows, at least the container's height.
    expect(rule('.data-table--fill:not(.data-table--content-after)', phone)).toBe('height: auto; min-height: 100%;');
  });

  it('the document’s global rules are held off the table’s own controls (measured in Chromium)', () => {
    // A document rule beats an Ionic `:host` rule, even Tailwind's layered preflight: Ionic's ios
    // host values come back, and polish.css's restyling of ion-button/ion-card/ion-card-header goes.
    expect(rule(':where(.data-table) ion-button')).toMatch(/height: auto; margin: 4px 2px; text-transform: inherit; font-weight: 500; --border-radius: 6px/);
    expect(rule(':where(.data-table) ion-button[fill="clear"]')).toMatch(/font-weight: normal; --color: var\(--ion-color-primary, #0091ce\)/);
    expect(rule(':where(.data-table) ion-button > ion-icon[slot="start"]')).toBe('margin-inline-start: -0.3em;');
    // The table's ion-selects take its --border-radius (16px).
    expect(rule(':where(.data-table) ion-select')).toBe('--border-radius: inherit;');
    expect(rule('.data-table__title')).toContain('letter-spacing: inherit');
    expect(rule('.data-table__selection-clear')).toContain('padding: revert');
    expect(rule('.data-table :deep(*)')).toBe('scrollbar-width: auto;');
  });

  it('the searchbar rules stay WEAKER than Ionic’s own classes', () => {
    expect(STYLE, 'a scoped copy outweighs Ionic: only a phone under 375 px does, for its padding').not.toMatch(/ion-searchbar\s*(\.|\{(?! padding-inline: 0; \}))/);
    expect(rule(':where(.data-table__search) ion-searchbar', WEAK)).toBe('--background: var(--background); --border-radius: 10px; padding: 0; min-height: 44px;');
    expect(rule(':where(.data-table__search) ion-searchbar.ion-no-border', WEAK)).toBe('--box-shadow: none;');
    expect(rule(':where(.data-table__search) .searchbar-input', WEAK)).toBe('line-height: normal;');
    expect(rule(':where(.data-table__search) .searchbar-clear-button', WEAK)).toBe('font: revert; cursor: revert;');
  });
});

describe('the approved record table presentation', () => {
  it('keeps the head compact and fits the «+N» icon and count in its 44px column', () => {
    const head = rule('.data-table__head > th');
    expect(head).toContain('height: 48px');
    expect(head).toContain('background: var(--ep-surface-muted)');
    expect(head).toContain('font-variant-numeric: tabular-nums');
    const more = rule('.data-table__more-columns');
    expect(more).toContain('width: 100%');
    expect(more).toContain('margin: 0');
    expect(more).toContain('--padding-start: 0');
    expect(more).toContain('--padding-end: 0');
    expect(rule('.data-table__more-columns::part(native)')).toContain('justify-content: center');
  });

  it('gives rows one shared density and keeps eight pixels between the arrow and the actions', () => {
    expect(rule('.data-table__row > td, .data-table__row > th')).toContain('height: 60px');
    expect(rule('.data-table__row > td, .data-table__row > th')).toContain('padding: 6px 8px');
    expect(rule('.data-table__row > .data-table__cell--expand')).toContain('padding: 0');
    expect(rule('.data-table__row > .data-table__cell--actions')).toContain('padding-inline-start: 8px');
    expect(rule('.data-table__expand ion-icon')).toContain('transition: transform var(--ep-transition)');
  });

  it('the first column’s header label starts where its cells’ content does, a date as much as a name', () => {
    const inline = (body: string) => body.match(/padding-inline: ([^;]+)/)?.[1];
    const head = rule('.data-table__head > .data-table__cell--identity > span, .data-table__head > .data-table__cell--identity > .data-table__sort');
    expect(inline(rule('.data-table__row > .data-table__cell--identity'))).toBe('4px');
    expect(inline(head)).toBe('4px');
  });

  it('a column’s alignment is one rule for its header and its cells, whatever paints the value: text, a slot or a switch', () => {
    // A slot's value or a switch is a flex item: `text-align` does not move it, only its box's justification does.
    // `end` is the line's end in any flow, also in a sort button that lays its label first from the right.
    expect(rule('.data-table__cell.data-table__cell--right')).toBe('text-align: right; font-variant-numeric: tabular-nums; --data-table-justify: safe end;');
    expect(rule('.data-table__cell.data-table__cell--center')).toBe('text-align: center; --data-table-justify: safe center;');
    const follows = 'justify-content: var(--data-table-justify, flex-start)';
    expect(rule('.data-table__cell-content')).toContain(follows);
    expect(rule('.data-table__head > th > span:not(.data-table__sr-only)')).toContain(follows);
    expect(rule('.data-table__sort')).toContain(follows);
    expect(STYLE, 'no part aligns a column on its own').not.toMatch(/\.data-table__(head|row) > \.data-table__cell--(right|center)\s*[{,]/);
    expect(STYLE).not.toMatch(/\.data-table__cell--(right|center) \.data-table__sort\s*\{[^}]*(justify-content|text-align)/);
  });

  it('distributes several slot roots in a flex row and wraps the record name without ellipsis', () => {
    const content = rule('.data-table__cell-content');
    expect(content).toContain('display: flex');
    expect(content).toContain('align-items: center');
    expect(content).toContain('flex-wrap: wrap');
    const identity = rule('.data-table__cell--identity :deep(.data-table__text)');
    expect(identity).toContain('white-space: normal');
    expect(identity).toContain('overflow-wrap: break-word');
    expect(identity).toContain('text-overflow: clip');
  });

  it('paints the identity’s icon and gap with the same 44px and 12px the fit reserves', () => {
    expect(rule('.data-table')).toContain('container-type: inline-size');
    expect(rule('.data-table__identity')).toContain('gap: 12px');
    expect(rule('.data-table__identity-icon')).toContain('width: 44px');
    expect(rule('.data-table__identity-icon')).toContain('height: 44px');
    expect(rowSource).not.toContain('.data-table__identity-icon');
  });

  it('opens an opaque card whose fields respond to their container: one, three, then four columns', () => {
    const card = rule('.data-table__child-card');
    expect(card).toContain('container-type: inline-size');
    expect(card).toContain('border: 1px solid var(--border-color)');
    expect(card).toContain('border-radius: var(--ep-radius-lg)');
    expect(card).toContain('background: var(--background)');
    expect(childRowSource).not.toContain('ep-glass');
    expect(childRowSource).toContain('@container (min-width: 600px)');
    expect(childRowSource).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(childRowSource).toContain('@container (min-width: 1000px)');
    expect(childRowSource).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
  });

  it('paints Automatic as the active choice, a framed preview and a full-height phone sheet', () => {
    expect(columnsModalSource).toContain("'data-table__automatic--active': automatic");
    expect(rule('.data-table__automatic--active')).toContain('background: var(--ep-primary-tint)');
    expect(columnsModalSource).toMatch(/<ion-item\s+button\s+:detail="false"\s+lines="full"\s+:class="\['data-table__automatic'/);
    expect(columnsModalSource).toContain(':detail="false"');
    expect(rule('.data-table__automatic')).toContain('text-align: start');
    expect(rule('.data-table__columns-modal::part(content)')).toContain('display: flex');
    expect(rule('.data-table__columns-modal::part(content)')).toContain('height: 100%');
    expect(rule('.data-table__columns')).toContain('flex: 1 1 auto');
    expect(rule('.data-table__preview-frame')).toContain('border-radius: var(--ep-radius-md)');
    const phone = rule('.data-table__columns-modal', media('(max-width: 640px)'));
    expect(phone).toContain('--width: 100%');
    expect(phone).toContain('--height: 100%');
    expect(columnsModalSource).toContain(':breakpoints="isMobile ? [0, 1] : undefined"');
  });

  it('lays the preview out at its content: each cell on one line but a long name, whose codes stay whole, its frame scrolling sideways', () => {
    expect(rule('.data-table__preview-frame')).toMatch(/overflow-x: auto;.*container-type: inline-size;/);
    const table = rule('.data-table__preview');
    expect([table.includes('width: max-content; min-width: 100%'), table.includes('table-layout: fixed')]).toEqual([true, false]);
    expect(['th, .data-table__preview td', 'tbody th'].map((s) => /white-space: \w+/.exec(rule(`.data-table__preview ${s}`))?.[0]), 'a long name wraps').toEqual(['white-space: nowrap', 'white-space: normal']);
    expect([':deep(.data-table__text)', 'tbody th :deep(.data-table__cell-content)'].map((s) => rule(`.data-table__preview ${s}`)), 'a phone shows the next column beside the name, never narrower than its longest word').toEqual(['max-width: 20rem;', 'min-width: min-content; max-width: min(20rem, 50cqi);']);
    expect(['.data-table__preview :deep(.data-table__identity)', '.data-table__preview :deep(.data-table__identity-icon)', '.data-table__preview tbody th :deep(.data-table__identity-text > *)'].map((s) => rule(s)).join(' '), 'the lines of the name hold its longest word').toMatch(/gap: 4px.*width: 32px.*min-width: auto;$/);
    expect(rule('.data-table__preview tbody th :deep(.ep-text-whole)'), 'a document number of the name counts whole in its width').toBe('display: inline-block; white-space: nowrap;');
    expect(columnsModalSource).not.toContain('crowded');
  });

  it('loads with a table-shaped skeleton: a head and six divided rows, never cards', () => {
    expect(TEMPLATE).toContain('class="data-table__skeleton-head"');
    expect(TEMPLATE).toContain('class="data-table__skeleton-row"');
    expect(TEMPLATE).not.toContain('data-table__skeleton-card');
    expect(rule('.data-table__skeleton-table')).toContain('table-layout: fixed');
    expect(rule('.data-table__skeleton-head')).toContain('background: var(--ep-surface-muted)');
    expect(rule('.data-table__skeleton-row')).toContain('border-bottom: 1px solid var(--border-color-soft)');
  });

  it('a sortable header shows its indicator at rest, attenuated, and the sorted one its arrow in full colour', () => {
    const caret = rule('.data-table__caret');
    expect(caret).toContain('display: inline-flex');
    expect(caret).toContain('opacity: 0.6');
    expect(rule('.data-table__caret--active')).toBe('opacity: 1; color: var(--primary);');
    expect(rule('.data-table__sort:hover .data-table__caret, .data-table__sort:focus-visible .data-table__caret')).toBe('opacity: 1;');
  });

  it('a label without room on one line breaks between words, never inside one, its indicator beside it', () => {
    const button = rule('.data-table__sort');
    expect(button).toContain('flex-wrap: nowrap');
    expect(button).toContain('min-height: 44px; overflow: hidden');
    expect(button).not.toMatch(/max-height|line-height/);
    // The label does not grow, so its indicator stays beside it instead of drifting to the next column's label.
    expect(rule('.data-table__sort > .data-table__label')).toBe('min-width: 0;');
    expect(rule('.data-table__head .data-table__label')).toBe('white-space: normal;');
    expect(STYLE, 'a header breaks no word').not.toMatch(/\.data-table__(head|label|sort)[^{]*\{[^}]*(overflow-wrap|word-break)/);
    // A right-aligned header lays its label last, so it ends where its values end.
    expect(rule('.data-table__head > .data-table__cell--right .data-table__sort')).toBe('flex-direction: row-reverse;');
    expect(STYLE).not.toContain('order: -1');
  });

  it('a box a slot paints in a cell shrinks with the cell: no direct child of its content is held at its widest word', () => {
    // A flex item's automatic minimum is its min-content width, so a wrapper around a status label would keep the
    // label's longest word and overflow the column; the measuring layout is `max-content` and never shrinks it.
    expect(rule('.data-table__cell-content > :deep(*)')).toBe('min-width: 0;');
  });

  it('never cuts a status label nor lets it out of its cell: it wraps, and a word wider than the column breaks', () => {
    const label = rule('.data-table__cell-content :deep(.status-pill .status-pill__label)');
    expect(label).toContain('white-space: normal');
    expect(label).toContain('overflow-wrap: break-word');
    expect(label).toContain('overflow: visible');
    expect(label).toContain('text-overflow: clip');
  });

  it('while it measures, lays every cell out whole: on one line, as wide as itself, the switch’s note aside', () => {
    const content = rule('[data-measuring] .data-table__cell-content');
    expect(content).toContain('width: max-content');
    expect(content).toContain('flex-wrap: nowrap');
    expect(rule('[data-measuring] .data-table__cell-note')).toContain('display: none');
    expect(rule('[data-measuring] .data-table__head > th > span:not(.data-table__sr-only), [data-measuring] .data-table__sort')).toContain('width: max-content');
    // The sort indicator is always painted, so a header is measured with it, as it shows.
    expect(STYLE).not.toContain('[data-measuring] .data-table__caret');
  });

  it('keeps a header’s screen-reader text a hidden 1px box: the label’s row of 44px and its padding never reach it', () => {
    const label = rule('.data-table__head > th > span:not(.data-table__sr-only)');
    expect(label).toContain('min-height: 44px');
    expect(label).toContain('padding: 0 8px');
    const headSpans = [...STYLE.matchAll(/([^{}]*)\{/g)].flatMap((m) => m[1].split(',')).map((s) => s.trim()).filter((s) => /\.data-table__head > th > span(?![\w:-])/.test(s));
    expect(headSpans, 'every rule for a header’s own span leaves the screen-reader text out').toEqual([]);
    const hidden = rule('.data-table__sr-only');
    expect(hidden).toContain('position: absolute');
    expect(hidden).toContain('width: 1px');
    expect(hidden).toContain('height: 1px');
  });

  it('keeps a 1px infinite scroll in the layout until a load is pending: Ionic never asks for more from a box of no height', () => {
    const infiniteStyle = infiniteSource.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '';
    expect(infiniteStyle).not.toMatch(/\.data-table__infinite[^{]*\{[^}]*display: none/);
    expect(infiniteSource).toContain("'data-table__infinite--pending': pending");
    const idle = rule('.data-table__infinite:not(.data-table__infinite--pending)');
    expect(idle).toContain('height: 1px');
    expect(idle).toContain('overflow: hidden');
  });

  it('drops the «+N» icon in a narrow container so even two digits fit the 44px target', () => {
    expect(tableViewSource).toContain('@container (max-width: 600px)');
    expect(tableViewSource).toMatch(/@container \(max-width: 600px\) \{[\s\S]*\.data-table__more-columns > ion-icon\[slot="start"\], \.data-table__more-columns-value > ion-icon \{ display: none; \}/);
  });

  it('gives the opened row outer margin, inner padding and separation between field pairs', () => {
    expect(rule('.data-table__child-cell')).toContain('padding: 6px 8px');
    expect(rule('.data-table__child-card')).toContain('padding: 12px');
    expect(rule('.data-table__fields')).toContain('row-gap: 6px');
    expect(rule('.data-table__field')).toContain('padding: 6px 0');
  });
});

describe('the filters panel: pushes the list from 834 px, a sheet over the content area below', () => {
  it('≥ 834px: while open the surface is two columns, the list (toolbar, rows, footer) and the 360px panel', () => {
    const desk = media('(min-width: 834px)');
    expect(rule('.data-table__surface--panel', desk)).toBe(
      'display: grid; grid-template-columns: minmax(0, 1fr) 360px; grid-template-rows: auto minmax(0, 1fr) auto;',
    );
    expect(rule('.data-table__surface--panel > .data-table__pager', desk)).toBe('grid-column: 1; grid-row: 3;');
    expect(rule('.data-table__surface--panel > .data-table__drawer', desk)).toMatch(/^position: static; grid-column: 2; grid-row: 1 \/ -1;/);
  });

  it('< 834px: a fixed sheet between the measured top and bottom of the content area, its footer over the safe area', () => {
    const sheet = media('(max-width: 833.98px)');
    expect(rule('.data-table__drawer', sheet)).toMatch(
      /^position: fixed; inset: 0; top: var\(--data-table-sheet-top, 0px\); bottom: var\(--data-table-sheet-bottom, 0px\); width: 100%;/,
    );
    expect(rule('.data-table__drawer-foot', sheet)).toBe('padding-bottom: calc(0.6rem + var(--data-table-sheet-safe-bottom));');
    // Unmeasured, the sheet keeps the screen edges and the device's safe area.
    const root = rule('.data-table');
    expect(root).toContain('--data-table-sheet-top: 0px;');
    expect(root).toContain('--data-table-sheet-bottom: 0px;');
    expect(root).toContain('--data-table-sheet-safe-bottom: env(safe-area-inset-bottom, 0px);');
  });

  it('the funnel is a 44px tool button with its count in a pill on its corner', () => {
    expect(rule('.data-table__filter-button')).toMatch(/width: 44px; height: 44px/);
    // Ionic clips its native button (`--overflow: hidden`), which cuts the pill on the corner in half
    // (measured in Chromium at 390, 834 and 1440 px).
    expect(rule('.data-table__filter-button')).toContain('--overflow: visible');
    expect(rule('.data-table__filter-button', media('(pointer: coarse), (max-width: 834px)'))).toBe('width: 44px; height: 44px;');
    expect(rule('.data-table__filter-button .data-table__filter-count')).toMatch(/^position: absolute; top: -5px; right: -5px;/);
  });
});

describe('nothing of the table is cut off (measured in Chromium)', () => {
  it('a range shares the panel width: its two ends may shrink below the date field’s own width', () => {
    // A flex item never shrinks below its content (`min-width: auto`): two date fields side by side
    // reach 21px past the 360px panel and «To» loses its border.
    expect(rule('.data-table__drawer-range > ion-input')).toBe('flex: 1 1 0; min-width: 0;');
  });

  it('the search box’s example text ends in «…» where the box is short of it; its widths stay', () => {
    // A crowded desktop row shrinks the box to its 12rem minimum: without the ellipsis an example text longer than
    // that is cut with no sign (measured in Chromium). At 16 px, as every other field (DataTableToolbar.vue says why).
    expect(rule('.data-table__search :deep(.searchbar-input)')).toBe('text-overflow: ellipsis; font-size: 16px;');
    // The base rule by its text, as the rest of the search's rules.
    expect(STYLE).toContain('.data-table__search { flex: 0 1 22rem; min-width: 12rem; max-width: 24rem; }');
  });
});
