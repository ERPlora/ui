// Ionic keeps the `part="label"` of an `ion-toggle`, an `ion-checkbox` and an `ion-radio` on one line ending in «…»: in a
// form's one-column grid it widens the form past a phone's screen, in a narrower box it cuts the name of the choice, and
// in a dropdown a long option cannot be read before it is chosen. happy-dom lays nothing out, so these read the rule;
// the boxes are measured by the Hub's e2e (settings-form-footer.spec.ts, screens-text-fits.spec.ts and
// fix-ui-select-long-option-reads-whole.spec.ts) and the panel's, in English and in Spanish.
import { describe, expect, it } from 'vitest';

import { rulesFor, themeSheet, valueOf } from './__tests__/sheetRules';

const polish = themeSheet('polish.css');

describe('polish.css: the label of a switch, a checkbox or a radio', () => {
  it.each(['ion-toggle', 'ion-checkbox', 'ion-radio'])(
    'a long label of an %s goes on to the next line between words, on every screen and in a dropdown alike',
    (control) => {
      expect(valueOf(polish, `${control}::part(label)`, 'white-space')).toBe('normal');
    },
  );

  it('the rule says nothing else: no clamp or hidden overflow in it cuts the label again', () => {
    expect(rulesFor(polish, 'ion-radio::part(label)').map((rule) => rule.body.trim())).toEqual(['white-space: normal;']);
  });
});
