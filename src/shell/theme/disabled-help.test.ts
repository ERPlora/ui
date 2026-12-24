// A select or a switch that is off says under itself why (its helper text), and that reason has to be read. Ionic dims
// the whole control (`:host(.select-disabled)` and `:host(.toggle-disabled)`: opacity 0.38 in md, 0.3 in ios), its helper
// text with it, down to 1.6–1.9:1. The theme keeps the control whole and dims what Ionic dims except the helper text:
// the select's `wrapper` (its label, text, icon and outline; the helper text lives in `bottom`), the switch's `track`
// (the handle is inside it) and the switch's own words, by their colour (its helper text is inside `label`, with a
// colour of its own). happy-dom lays nothing out, so these read the rule; the Hub's e2e measures the helper text
// (off-controls-say-why.spec.ts).
import { describe, expect, it } from 'vitest';

import { rulesFor, themeSheet, valueOf } from './__tests__/sheetRules';

const polish = themeSheet('polish.css');

describe('polish.css: a select or a switch that is off', () => {
  it.each(['ion-select.select-disabled', 'ion-toggle.toggle-disabled'])('%s is not dimmed whole, so its helper text reads', (control) => {
    expect(valueOf(polish, control, 'opacity')).toBe('1');
  });

  it.each([
    ['md', '0.38'],
    ['ios', '0.3'],
  ])('in %s mode the rest of it is dimmed as Ionic dims it, %s', (mode, opacity) => {
    expect(valueOf(polish, `ion-select.select-disabled.${mode}::part(wrapper)`, 'opacity')).toBe(opacity);
    expect(valueOf(polish, `ion-toggle.toggle-disabled.${mode}::part(track)`, 'opacity')).toBe(opacity);
    expect(valueOf(polish, `ion-toggle.toggle-disabled.${mode}`, 'color')).toBe(`rgba(var(--ion-text-color-rgb, 0, 0, 0), ${opacity})`);
  });

  it('never dims a helper text: no rule of the sheet touches it', () => {
    const helper = ['ion-select::part(helper-text)', 'ion-toggle::part(helper-text)', 'ion-select.select-disabled::part(bottom)'];
    expect(helper.flatMap((selector) => rulesFor(polish, selector))).toEqual([]);
  });
});
