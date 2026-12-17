// CSS is not applied under happy-dom, so these read the rules of stat-card.css themselves: the look of the figure card
// (StatCard) and of the row that holds several.
import { describe, expect, it } from 'vitest';

import { colour, contrast, themes } from '../../components/__tests__/themeContrast';
import { contentCardFaults, pixels, rules, rulesFor, selectorsOf, themeSheet, valueOf } from './__tests__/sheetRules';

const css = themeSheet('stat-card.css');
/** The sheet without its `@media` blocks: the look every person gets, before reduced motion or forced colours. */
const base = css.replace(/@media[^{]*\{[\s\S]*?\}\s*\}/g, '');
const CARD = '.ep-stat-card';
const GRID = '.ep-stat-grid';
const LIVE = '.ep-stat-card--live';
const LINK = '.ep-stat-card.ep-stat-card--link';
const SERIES = [1, 2, 3, 4, 5, 6] as const;

/** The custom property `name` set by the rules with exactly `selector`. */
const custom = (selector: string, name: string): string | undefined => valueOf(css, selector, name);

/** The body of each `@container (max-width: <n>rem)` rule for the cards of a row, by its width in rem. */
function rowBreakpoints(): Map<number, string> {
  const found = [...css.matchAll(/@container \(max-width: ([\d.]+)rem\)\s*\{\s*\.ep-stat-grid > \*\s*\{([^}]*)\}/g)];
  return new Map(found.map((m) => [Number(m[1]), m[2]]));
}

describe('stat-card.css: the look of a figure card', () => {
  it('styles nothing but the card and its row', () => {
    const selectors = selectorsOf(css);
    expect(selectors.length).toBeGreaterThan(20);
    expect(selectors.filter((selector) => !selector.startsWith(CARD) && !selector.startsWith(GRID))).toEqual([]);
  });

  it('is an opaque content card: no glass, and colours only from the theme', () => {
    expect(contentCardFaults(css)).toEqual([]);
  });

  it('paints series 1 unless the card says another tone, and each tone reads its own data colour and gradient', () => {
    expect(custom(CARD, '--stat-card-tone')).toBe('var(--ep-data-1)');
    expect(custom(CARD, '--stat-card-gradient')).toBe('var(--ep-data-1-gradient)');
    for (const series of SERIES) {
      const tone = `${CARD}[data-tone='${series}']`;
      expect(custom(tone, '--stat-card-tone'), tone).toBe(`var(--ep-data-${series})`);
      expect(custom(tone, '--stat-card-gradient'), tone).toBe(`var(--ep-data-${series}-gradient)`);
    }
  });

  it('the lively card is its tone’s gradient with every text and icon in the colour made for it', () => {
    const live = `${CARD}${LIVE}`;
    expect(valueOf(base, live, 'background')).toBe('var(--stat-card-gradient)');
    expect(valueOf(base, live, 'color')).toBe('var(--ep-data-on-gradient)');
    for (const part of ['__icon', '__note', '__chevron']) {
      expect(valueOf(css, `${LIVE} .ep-stat-card${part}`, 'color'), part).toBe('var(--ep-data-on-gradient)');
    }
    expect(valueOf(css, `${LIVE} .ep-stat-card__trend[data-trend]`, 'color')).toBe('var(--ep-data-on-gradient)');
  });

  // StatusPill measures its words against its tint over the card's surface; on the gradient that surface must be there.
  it('on the lively card the status pill lays the card’s own surface under its tint, where its contrast is measured', () => {
    expect(custom(`${LIVE} .ep-stat-card__status`, '--status-pill-surface')).toBe('var(--ion-card-background)');
    expect(custom(`${CARD} .ep-stat-card__status`, '--status-pill-surface')).toBeUndefined();
  });

  it('the soft card keeps the surface and writes its trend in the theme’s AA text colours', () => {
    expect(valueOf(css, `${CARD} .ep-stat-card__note`, 'color')).toBe('var(--ep-text-muted)');
    expect(valueOf(css, `${CARD} .ep-stat-card__trend[data-trend='success']`, 'color')).toBe('var(--ep-success-text)');
    expect(valueOf(css, `${CARD} .ep-stat-card__trend[data-trend='danger']`, 'color')).toBe('var(--ep-danger-text)');
    expect(valueOf(css, `${CARD} .ep-stat-card__trend[data-trend='neutral']`, 'color')).toBe('var(--ep-text-muted)');
    expect(valueOf(css, `${CARD} .ep-stat-card__error`, 'color')).toBe('var(--ep-danger-text)');
  });

  for (const { name, scope } of themes()) {
    it(`a soft card’s icon reads 3:1 on its tinted tile, every tone — ${name}`, () => {
      const failures: string[] = [];
      for (const series of SERIES) {
        const card = { ...scope, '--stat-card-tone': `var(--ep-data-${series})` };
        const ink = colour(custom(CARD, '--stat-card-ink')!, card);
        const tint = colour(custom(CARD, '--stat-card-tint')!, card);
        const ratio = contrast(ink, tint);
        if (ratio < 3) failures.push(`series ${series}: ${ratio.toFixed(2)}:1`);
      }
      expect(valueOf(css, `${CARD} .ep-stat-card__icon`, 'color')).toBe('var(--stat-card-ink)');
      expect(valueOf(css, `${CARD} .ep-stat-card__icon`, 'background')).toBe('var(--stat-card-tint)');
      expect(failures, failures.join('; ')).toEqual([]);
    });
  }

  it('draws the sparkline as a 2 px line in the card’s ink, white on the lively card, at the foot of the card', () => {
    const spark = `${CARD} .ep-stat-card__spark`;
    expect(valueOf(css, spark, 'color')).toBe('var(--stat-card-ink)');
    expect(valueOf(css, spark, 'margin-top')).toBe('auto');
    expect(valueOf(css, `${CARD} .ep-stat-card__meta + .ep-stat-card__spark`, 'margin-top')).toBe('0.5rem');
    expect(valueOf(css, `${spark} polyline`, 'stroke')).toBe('currentColor');
    expect(valueOf(css, `${spark} polyline`, 'stroke-width')).toBe('2');
    expect(valueOf(css, `${spark} polyline`, 'fill')).toBe('none');
    expect(valueOf(css, `${LIVE} .ep-stat-card__spark`, 'color')).toBe('var(--ep-data-on-gradient)');
  });

  for (const { name, scope } of themes()) {
    it(`a soft card’s sparkline reads 3:1 on the card, every tone — ${name}`, () => {
      const failures: string[] = [];
      const surface = colour('var(--ion-card-background)', scope);
      for (const series of SERIES) {
        const ink = colour(custom(CARD, '--stat-card-ink')!, { ...scope, '--stat-card-tone': `var(--ep-data-${series})` });
        const ratio = contrast(ink, surface);
        if (ratio < 3) failures.push(`series ${series}: ${ratio.toFixed(2)}:1`);
      }
      expect(failures, failures.join('; ')).toEqual([]);
    });
  }

  it('in a narrow card (two a row on a phone) the label goes under the icon, so no word is split', () => {
    const narrow = [...css.matchAll(/@container \(max-width: ([\d.]+)rem\)\s*\{((?:[^{}]*\{[^}]*\})+)\s*\}/g)].find((m) =>
      m[2].includes('.ep-stat-card__heading'),
    );
    expect(narrow, 'a container query of the card itself').toBeDefined();
    // Half of a 375 px phone's row is about 165 px; a card in a row of four on a desktop is over 230 px.
    expect(Number(narrow![1]) * 16).toBeGreaterThan(165);
    expect(Number(narrow![1]) * 16).toBeLessThan(230);
    expect(valueOf(narrow![2], `${CARD} .ep-stat-card__head`, 'flex-wrap')).toBe('wrap');
    expect(valueOf(narrow![2], `${CARD} .ep-stat-card__heading`, 'flex-basis')).toBe('100%');
    expect(valueOf(narrow![2], `${CARD} .ep-stat-card__heading`, 'order')).toBe('1');
  });

  // Two a row on a 375 px phone, a card leaves its figure about 131 px; «11.325.374,84 €» at the row's 20 px takes some
  // 160, and split over two lines it reads as another number.
  it('writes its figure whole on one line, shrinking it with the card until it fits', () => {
    const value = `${CARD} .ep-stat-card__value`;
    expect(valueOf(base, value, 'white-space')).toBe('nowrap');
    expect(valueOf(base, value, '--stat-card-value-size')).toBe('clamp(1.25rem, 10cqi, 2rem)');
    // The card's width over the figure's own in ems (StatCard says it), and no larger than the card's usual size.
    expect(valueOf(base, value, 'font-size')).toBe('min(var(--stat-card-value-size), 100cqi / var(--stat-card-value-width, 1))');
  });

  it('wraps the words of its bottom row next to their icon, never leaving the icon alone on a line', () => {
    expect(valueOf(css, `${CARD} .ep-stat-card__meta`, 'flex-wrap')).toBe('wrap');
    expect(valueOf(css, `${CARD} .ep-stat-card__text`, 'flex')).toBe('1 1 6rem');
    expect(valueOf(css, `${CARD} .ep-stat-card__text`, 'min-width')).toBe('0');
  });

  it('keeps its Retry at least 48 px tall', () => {
    expect(valueOf(css, `${CARD} .ep-stat-card__retry`, 'min-height')).toBe('var(--ep-touch-min)');
    expect(pixels(valueOf(css, CARD, 'min-height'))).toBeGreaterThanOrEqual(48);
  });

  it('rings a focused link card with the theme’s focus ring, and lifts it under the pointer', () => {
    expect(valueOf(css, `${LINK}:focus-visible`, 'box-shadow')).toContain('var(--ep-focus-ring)');
    expect(valueOf(css, `${LINK}:focus-visible`, 'outline')).toBe('none');
    expect(valueOf(base, `${LINK}:hover`, 'transform')).toBe('translateY(-2px)');
    expect(valueOf(base, `${LINK}:active`, 'transform')).toBe('scale(var(--ep-press-scale))');
  });

  it('stays still for a person who asks for reduced motion, and plain in forced colours', () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\})\s*\}/.exec(css)?.[1] ?? '';
    expect(rules(reduced).some((rule) => rule.selectors.includes(`${LINK}:hover`) && /transform:\s*none/.test(rule.body))).toBe(true);
    const forced = /@media \(forced-colors: active\)\s*\{([\s\S]*?\})\s*\}/.exec(css)?.[1] ?? '';
    expect(rulesFor(forced, `${CARD}${LIVE}`).map((rule) => rule.body).join(';')).toMatch(/background:\s*Canvas/);
  });
});

describe('stat-card.css: the row of figure cards', () => {
  it('is its own container with four columns', () => {
    expect(valueOf(css, GRID, 'container-type')).toBe('inline-size');
    expect(valueOf(css, GRID, 'display')).toBe('grid');
    expect(valueOf(css, GRID, 'grid-template-columns')).toBe('repeat(4, minmax(0, 1fr))');
  });

  it('holds four cards a row when wide, two on a tablet or a phone, and one only below a phone’s width', () => {
    const breakpoints = rowBreakpoints();
    expect([...breakpoints.keys()].sort((a, b) => b - a)).toHaveLength(2);
    const [tablet, narrow] = [...breakpoints.entries()].sort((a, b) => b[0] - a[0]);
    // A tablet (820 px) or a desktop with the menu open (1024 px) gives the row less than its first width.
    expect(tablet[0] * 16).toBeGreaterThan(820);
    expect(tablet[0] * 16).toBeLessThan(1100);
    expect(tablet[1]).toMatch(/grid-column:\s*span 2/);
    // A 375 px phone gives the row about 343 px: still two cards.
    expect(narrow[0] * 16).toBeLessThan(343);
    expect(narrow[1]).toMatch(/grid-column:\s*span 4/);
  });
});

describe('stat-card.css: the strip of figures over a list', () => {
  const STRIP = `${GRID}.ep-stat-grid--strip`;
  /** The sheet without its container queries: the strip wider than a phone. */
  const wide = base.replace(/@container[^{]*\{(?:[^{}]*\{[^}]*\})+\s*\}/g, '');

  it('wider than a phone puts every card in one row, so the list keeps the screen', () => {
    expect(valueOf(wide, STRIP, 'grid-auto-flow')).toBe('column');
    expect(valueOf(wide, STRIP, 'grid-auto-columns')).toBe('minmax(0, 1fr)');
    expect(valueOf(wide, STRIP, 'grid-template-columns')).toBe('none');
    // More specific than the row's two-a-row rule of a tablet.
    expect(valueOf(wide, `${STRIP} > *`, 'grid-column')).toBe('auto');
  });

  it('keeps a gap from the list under it, as wide as the gap between its cards', () => {
    expect(valueOf(base, STRIP, 'margin-block-end')).toBe(valueOf(base, STRIP, 'gap'));
  });

  it('makes its cards compact, with a smaller figure that still shrinks with the card until it fits', () => {
    const card = '.ep-stat-grid--strip .ep-stat-card';
    expect(valueOf(wide, card, 'min-height')).toBe('0');
    expect(pixels(valueOf(wide, card, 'padding'))).toBeLessThan(16);
    expect(valueOf(wide, `${card} .ep-stat-card__value`, '--stat-card-value-size')).toBe('clamp(0.9375rem, 9cqi, 1.5rem)');
    expect(valueOf(wide, `${card} .ep-stat-card__value`, 'font-size')).toBeUndefined();
  });

  it('is a container of its own name, so a card asks how wide the row is, not itself', () => {
    expect(valueOf(css, GRID, 'container-name')).toBe('ep-stat-row');
  });

  // Three a row, a seven-figure amount («1.234.567,89 €», 111 px at 15 px) does not fit a phone's third (83 px of text).
  it('on a phone puts each figure on a row of its own, the label at the start and the whole amount at the end', () => {
    const phone = [...css.matchAll(/@container ep-stat-row \(max-width: ([\d.]+)rem\)\s*\{((?:[^{}]*\{[^}]*\})+)\s*\}/g)];
    expect(phone, 'one container query of the named row').toHaveLength(1);
    const [, width, body] = phone[0];
    // A 390 px phone gives the strip about 358 px, and a third of it is too narrow; a tablet's strip is over 780 px.
    expect(Number(width) * 16).toBeGreaterThan(450);
    expect(Number(width) * 16).toBeLessThan(640);
    const card = '.ep-stat-grid--strip .ep-stat-card';
    expect(valueOf(body, '.ep-stat-grid.ep-stat-grid--strip > *', 'grid-column')).toBe('1');
    expect(valueOf(body, card, 'flex-direction')).toBe('row');
    expect(valueOf(body, card, 'min-height')).toBe('var(--ep-touch-min)');
    expect(valueOf(body, `${card} .ep-stat-card__head`, 'flex')).toBe('1 1 auto');
    expect(valueOf(body, `${card} .ep-stat-card__value`, 'flex')).toBe('none');
    expect(valueOf(body, `${card} .ep-stat-card__value`, 'white-space')).toBe('nowrap');
    expect(valueOf(body, `${card} .ep-stat-card__value`, 'margin')).toBe('0');
    expect(valueOf(body, `${card} .ep-stat-card__icon`, 'display')).toBe('none');
    // An error and its Retry, and the loading line, take a line of their own under the label and the figure.
    expect(valueOf(body, card, 'flex-wrap')).toBe('wrap');
    expect(valueOf(body, `${card} .ep-stat-card__meta`, 'flex-basis')).toBe('100%');
  });

  it('has no other container query for the strip: the cards three a row keep their icon', () => {
    const unnamed = [...css.matchAll(/@container \((?:[^)]*)\)\s*\{((?:[^{}]*\{[^}]*\})+)\s*\}/g)];
    expect(unnamed.filter((m) => m[1].includes('ep-stat-grid--strip'))).toEqual([]);
  });
});

describe('stat-card.css: a pressable card', () => {
  const PRESSED = '.ep-stat-card.ep-stat-card--pressed';

  it('is a button that looks like the card: the page’s font, the text from the start, the whole cell', () => {
    const button = '.ep-stat-card:is(button)';
    expect(valueOf(base, button, 'font')).toBe('inherit');
    expect(valueOf(base, button, 'text-align')).toBe('start');
    expect(valueOf(base, button, 'width')).toBe('100%');
  });

  it('shows it is pressed with a ring in the card’s ink, not by a colour alone, and keeps the focus ring', () => {
    expect(valueOf(base, PRESSED, 'box-shadow')).toContain('inset 0 0 0 2px var(--stat-card-ink)');
    expect(valueOf(base, PRESSED, 'border-color')).toBe('var(--stat-card-ink)');
    expect(valueOf(css, `${PRESSED}:focus-visible`, 'box-shadow')).toContain('var(--ep-focus-ring)');
  });

  it('keeps the ring under the pointer, where it stays right after the tap that pressed it', () => {
    // Four classes, as the lively card's lift, and after it: the lift's shadow alone would take the ring off.
    const hover = `${PRESSED}:hover:not(:focus-visible)`;
    expect(valueOf(base, hover, 'box-shadow')).toContain('inset 0 0 0 2px var(--stat-card-ink)');
    expect(css.indexOf(hover)).toBeGreaterThan(css.indexOf(`${CARD}${LIVE}.ep-stat-card--link:hover`));
  });
});
