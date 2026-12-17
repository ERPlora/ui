// Ionic gives every tab of an `ion-segment` an equal share of the strip and keeps its label on one line ending in «…»: on
// a narrow phone a longer word than its neighbours is cut («Restablec…» beside «Importar» and «Exportar» at 320). happy-dom
// lays nothing out, so these read the rule; the boxes are measured by the Hub's e2e (screens-text-fits.spec.ts), in
// English and in Spanish, down to 320.
import { describe, expect, it } from 'vitest';

import { rulesFor, themeSheet, valueOf } from './__tests__/sheetRules';

const polish = themeSheet('polish.css');
const WITH_LABELS = 'ion-segment:has(ion-label)';

describe('polish.css: the tabs of a segment with labels', () => {
  it('a tab is never narrower than its label: a longer one takes what it needs and the others give up the room', () => {
    expect(valueOf(polish, WITH_LABELS, 'grid-auto-columns')).toBe('minmax(min-content, 1fr)');
  });

  it('when the labels add up to more than the strip, it slides sideways instead of hiding the last tabs', () => {
    expect(valueOf(polish, WITH_LABELS, 'overflow-x')).toBe('auto');
  });

  it('a strip that slides starts at its first tab: none is left past its start, where scrolling cannot reach', () => {
    // Ionic centres the tabs; centred, a strip wider than its box spills past both edges, and the part past the start
    // lies before the scroll's origin, out of reach (the first menus of a public page with seven of them on a phone).
    expect(valueOf(polish, WITH_LABELS, 'justify-content')).toBe('start');
  });

  it('the rule says nothing else', () => {
    expect(rulesFor(polish, WITH_LABELS).map((rule) => rule.body.trim())).toEqual([
      'grid-auto-columns: minmax(min-content, 1fr); justify-content: start; overflow-x: auto;',
    ]);
  });

  it('a strip of icons only keeps its equal shares: its fixed width holds its icons as they are', () => {
    expect(valueOf(polish, 'ion-segment', 'grid-auto-columns')).toBeUndefined();
    expect(valueOf(polish, 'ion-segment', 'overflow-x')).toBeUndefined();
  });
});
