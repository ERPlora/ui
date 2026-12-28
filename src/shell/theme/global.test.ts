// The shell's global stylesheet (`global.css`). CSS is not applied under happy-dom, so these read
// the rules themselves, or apply them in a window of their own. Tailwind's own sources (`@import … source(none)`, `@source`) are covered by
// `src/vite.test.ts`, with a real build.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'global.css'), 'utf8');

/** Bodies of the top-level `@layer base { … }` blocks (one level of nesting), comments removed, each run of blanks as
 *  one space. */
function baseLayer(): string {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...plain.matchAll(/@layer base\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)].map((m) => m[1]).join('\n').replace(/\s+/g, ' ');
}

/** Declarations of `selector` inside the `base` layer, whitespace-normalised. */
function baseRule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`(?:^|[},])\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(baseLayer())?.[1] ?? '';
  return body.replace(/\s+/g, ' ').trim();
}

describe('global.css: what a refusal brings into view', () => {
  it('a marked field keeps some air above, for its floating label, and room below for its reason, painted a moment later', () => {
    expect(css).toMatch(/^:is\(ion-input, ion-textarea, ion-select\)\.ion-invalid \{\n {2}scroll-margin-block: var\(--ion-padding, 16px\) 80px;\n\}/m);
  });
});

describe('global.css: Ionic hosts Tailwind’s preflight must not reset', () => {
  // Preflight's `* { padding: 0 }` (layer `base`) is a document rule, and a document rule always
  // beats a shadow `:host` rule. `revert-layer` in the SAME layer drops the reset for that host.
  it('ion-title in md keeps its side padding', () => {
    expect(baseRule('ion-title.md')).toBe('padding: revert-layer;');
  });

  it('ion-badge keeps its pill padding', () => {
    expect(baseRule('ion-badge')).toBe('padding: revert-layer;');
  });

  it('ion-chip keeps its side padding, and only that', () => {
    expect(baseRule('ion-chip')).toBe('padding-inline: revert-layer;');
  });

  it('an ion-icon child of an ion-chip keeps Ionic’s whole margin', () => {
    expect(baseRule('ion-chip > ion-icon')).toBe('margin: revert-layer;');
  });
});

/** Selectors of the `base` layer's rules that start with `prefix`, whitespace-normalised, in file order. */
function baseSelectors(prefix: string): string[] {
  return [...baseLayer().matchAll(/(?:^|[}])\s*([^{}]+?)\s*\{/g)]
    .map((m) => m[1].replace(/\s+/g, ' ').trim())
    .filter((selector) => selector.startsWith(prefix));
}

describe('global.css: the icon of a button keeps its gap to the label', () => {
  it('an ion-icon in the start slot of an ion-button gets back Ionic’s gap to its label, and only that', () => {
    expect(baseRule('ion-button > ion-icon[slot="start"]')).toBe('margin-inline-end: revert-layer;');
  });

  it('an ion-icon in the end slot of an ion-button gets back Ionic’s gap to its label, and only that', () => {
    expect(baseRule('ion-button > ion-icon[slot="end"]')).toBe('margin-inline-start: revert-layer;');
  });

  it('an ion-spinner in the start slot of an ion-button keeps the icon’s gap to its label, and only that', () => {
    expect(baseRule('ion-button > ion-spinner[slot="start"]')).toBe('margin-inline-end: calc(0.3em * 1.35);');
  });

  it('an ion-spinner in the end slot of an ion-button keeps the icon’s gap to its label, and only that', () => {
    expect(baseRule('ion-button > ion-spinner[slot="end"]')).toBe('margin-inline-start: calc(0.3em * 1.35);');
  });

  // A `margin: revert-layer`, or any rule on the outer side, would pull every SaaS icon 4.5–5.3 px into the button's
  // padding, so these four are the only rules of the layer on what an ion-button holds.
  it('no other base rule touches what an ion-button holds', () => {
    expect(baseSelectors('ion-button')).toEqual([
      'ion-button > ion-icon[slot="start"]',
      'ion-button > ion-icon[slot="end"]',
      'ion-button > ion-spinner[slot="start"]',
      'ion-button > ion-spinner[slot="end"]',
    ]);
  });
});

describe('global.css: the title of a sheet', () => {
  it('in ios it sits in the flex row between the buttons, not over them', () => {
    expect(baseRule('ion-modal ion-title.ios')).toBe('position: relative; padding-inline: 4px;');
  });

  // Ionic's title is one line cut with «…»: its shadow `.toolbar-title` says `white-space: nowrap`, out of reach of the
  // page's styles, so a task read «TSK-20261209-0002 — Pedir…» with its whole title nowhere else in its sheet. The words
  // sit in an element of their own, which takes the lines it needs, as Material's and iOS's dialogs do.
  it('its words take the lines they need instead of being cut with «…», a long word broken where it must', () => {
    expect(baseRule('ion-modal ion-title > *')).toBe('white-space: normal; overflow-wrap: break-word;');
  });

  it('no other base rule touches what a sheet holds', () => {
    expect(baseSelectors('ion-modal')).toEqual(['ion-modal ion-title.ios', 'ion-modal ion-title > *']);
  });
});

/** An outlined field, by the class Ionic gives it. */
const FIELDS = ['.input-fill-outline', '.textarea-fill-outline', '.select-fill-outline'];
const NEXT_IS_A_FIELD = FIELDS.map((field) => `+ ${field}`).join(', ');
const NEXT_OPENS_WITH_A_FIELD = FIELDS.map((field) => `+ * > ${field}:first-child`).join(', ');

describe('global.css: a text does not touch what follows it', () => {
  // An outlined field draws its label over its top edge, and preflight leaves a paragraph without its margin.
  it('a paragraph right above an outlined field, or above the block one opens, keeps the gap between two fields', () => {
    expect(baseRule(`p:has(${NEXT_IS_A_FIELD}), p:has(${NEXT_OPENS_WITH_A_FIELD})`)).toBe('margin-block-end: 14px;');
  });

  it('no other base rule touches a paragraph', () => {
    expect(baseSelectors('p')).toHaveLength(1);
  });

  // A row's line is drawn at the bottom of its inner box, inside the theme's padding: with three lines or more, the
  // text fills that box and its last line sits on the line unless the label keeps Ionic's margin above and below.
  it('the text of a row keeps Ionic’s gap above and below it, inside the row’s line', () => {
    expect(baseRule('ion-item > ion-label')).toBe('margin-block: revert-layer;');
  });

  // Ionic draws that gap on the text, not on what ends the row: a switch there has no margin at all.
  it('the text of a row keeps Ionic’s gap to whatever ends it (a value, a switch, a button), and only that', () => {
    expect(baseRule('ion-item > ion-label:has(~ [slot="end"])')).toBe('margin-inline-end: revert-layer;');
  });

  // Ionic gives no gap to a text that is not a label (the words of a checkbox, a block with a label in it).
  it('a row whose text is not a label keeps the same 8px to what ends it', () => {
    expect(baseRule('ion-item > :not(ion-label, [slot]):has(+ [slot="end"])')).toBe('margin-inline-end: 8px;');
  });

  // Whatever starts a row (the photo of a dish, the spinner of a row that loads) would sit against the row's text:
  // Ionic's 16px between them comes back. What sets its own margin keeps it: that rule is not layered.
  it('what starts a row keeps Ionic’s gap to the row’s text, and only that', () => {
    expect(baseRule('ion-item > [slot="start"]')).toBe('margin-inline-end: revert-layer;');
  });

  it('no other base rule touches what an ion-item holds', () => {
    expect(baseSelectors('ion-item')).toEqual([
      'ion-item > ion-label',
      'ion-item > ion-label:has(~ [slot="end"])',
      'ion-item > :not(ion-label, [slot]):has(+ [slot="end"])',
      'ion-item > [slot="start"]',
    ]);
  });
});

/** Declarations of the top-level `selector` outside every layer, comments removed, whitespace-normalised. */
function unlayeredRule(selector: string): string {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@layer\s+\w+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`(?:^|[};])\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(plain)?.[1] ?? '';
  return body.replace(/\s+/g, ' ').trim();
}

describe('global.css: the fields of a form one under another', () => {
  // An outlined field draws its label over its top edge, so it cannot touch the field above it. A form puts its
  // fields in this block instead of writing the rule in a stylesheet of its own.
  it('a block of fields leaves between them the gap a paragraph keeps above a field', () => {
    const above = baseRule(`p:has(${NEXT_IS_A_FIELD}), p:has(${NEXT_OPENS_WITH_A_FIELD})`);
    const gap = /margin-block-end:\s*([^;]+);/.exec(above)?.[1];
    expect(unlayeredRule('.ep-form-fields')).toBe(`display: grid; gap: ${gap};`);
  });
});

describe('global.css: a form window keeps each field clear of what sits above it', () => {
  // What a page puts straight in a form window's slot lies one under another in the window's body, and an outlined
  // field draws its raised label over its top edge: in «Edit supplier» the label of «Tax ID» sat under the edge of
  // «Name», the two fields touching.
  const GAP = /margin-block-end:\s*([^;]+);/.exec(baseRule(`p:has(${NEXT_IS_A_FIELD}), p:has(${NEXT_OPENS_WITH_A_FIELD})`))?.[1];

  /** The room above each element marked `data-probe` in `body`, with the base layer applied (happy-dom has no
   *  `@layer`, so its rules go in as they are). */
  async function roomAbove(body: string): Promise<Record<string, string>> {
    const win = new Window({ width: 390, height: 844 });
    win.document.head.innerHTML = `<style>${baseLayer()}</style>`;
    win.document.body.innerHTML = body;
    const probes = [...win.document.querySelectorAll('[data-probe]')];
    const room = Object.fromEntries(
      probes.map((el) => [el.getAttribute('data-probe'), win.getComputedStyle(el).getPropertyValue('margin-block-start')]),
    );
    await win.happyDOM.close();
    return room;
  }

  const windowBody = (slot: string): string => `<div class="ep-form-modal__body">${slot}</div>`;

  it('a field right under a field, a text or a notice keeps the gap of two fields above it', async () => {
    const room = await roomAbove(
      windowBody(`
        <ion-input class="input-fill-outline" data-probe="name"></ion-input>
        <ion-input class="input-fill-outline" data-probe="tax-id"></ion-input>
        <p>Pick where it goes.</p>
        <ion-select class="select-fill-outline" data-probe="under-a-text"></ion-select>
        <div role="status">Saved a minute ago.</div>
        <ion-textarea class="textarea-fill-outline" data-probe="under-a-notice"></ion-textarea>`),
    );
    expect(GAP).toBe('14px');
    expect(room).toEqual({ name: '', 'tax-id': GAP, 'under-a-text': GAP, 'under-a-notice': GAP });
  });

  it('so does a block that opens with a field, as a date does', async () => {
    const room = await roomAbove(
      windowBody(`
        <ion-input class="input-fill-outline"></ion-input>
        <div class="ep-picker-field" data-probe="date"><ion-input class="input-fill-outline"></ion-input></div>`),
    );
    expect(room).toEqual({ date: GAP });
  });

  it('a field without an outline, the fields of a page’s own grid and fields outside a form window keep their own', async () => {
    const room = await roomAbove(`
      ${windowBody(`
        <ion-input class="input-fill-outline"></ion-input>
        <ion-input data-probe="no-outline"></ion-input>
        <div class="grid"><ion-input class="input-fill-outline"></ion-input><ion-input class="input-fill-outline" data-probe="in-a-grid"></ion-input></div>`)}
      <div><ion-input class="input-fill-outline"></ion-input><ion-input class="input-fill-outline" data-probe="on-a-page"></ion-input></div>`);
    expect(room).toEqual({ 'no-outline': '', 'in-a-grid': '', 'on-a-page': '' });
  });
});

describe('global.css: the text shrinks with the interface size on an iPhone', () => {
  const IONIC = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../node_modules/@ionic/vue/css/structure.css'), 'utf8');
  /** The sheet without what happy-dom does not read: its comments, Tailwind's at-rules and the `base` layer. */
  const page = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^@(import|source)[^;]*;/gm, '').replace(/^@layer base \{[\s\S]*?^\}/gm, '');
  /** happy-dom drops the `-webkit-` name, the one Safari reads, so it goes in as a custom property. */
  const readable = (sheet: string): string => sheet.replaceAll('-webkit-text-size-adjust', '--webkit-text-size-adjust');

  /** `text-size-adjust` of <html> and <body>, each prefixed and not, with Ionic's sheet first as `createShell` loads it.
   *  happy-dom answers that it supports everything, so `ios` answers for `-webkit-touch-callout`, which only iOS has. */
  async function adjust(width: number, height: number, ios = true): Promise<string[]> {
    const win = new Window({ width, height });
    const supports = (condition: string): boolean => ios && condition === '(-webkit-touch-callout: none)';
    Object.defineProperty(win, 'CSS', { value: { supports } });
    win.document.head.innerHTML = `<style>${readable(IONIC)}</style><style>${readable(page)}</style>`;
    const values = [win.document.documentElement, win.document.body].flatMap((el) => {
      const style = win.getComputedStyle(el);
      return [style.getPropertyValue('--webkit-text-size-adjust'), style.getPropertyValue('text-size-adjust')];
    });
    await win.happyDOM.close();
    return values;
  }

  it('upright, the page and its body leave the text to the browser, over Ionic’s own values', async () => {
    expect(await adjust(375, 812)).toEqual(['auto', 'auto', 'auto', 'auto']);
  });

  it('on its side they keep Ionic’s values, which stop Safari from enlarging the text', async () => {
    expect(await adjust(812, 375)).toEqual(['100%', '100%', 'none', 'none']);
  });

  it('outside iOS, where the zoom already scales the text, they keep Ionic’s values upright too', async () => {
    expect(await adjust(375, 812, false)).toEqual(['100%', '100%', 'none', 'none']);
  });
});
