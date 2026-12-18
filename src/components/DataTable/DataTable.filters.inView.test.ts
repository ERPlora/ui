// From 834 px the filters panel sits beside the list, as tall as the table. A table that grows with its rows runs past
// the bottom of the screen, and the panel's «Clear» and «Apply» went down with it. happy-dom lays nothing out, so this
// pins the rules that keep them on screen; the Hub's browser test measures it.
import { describe, expect, it } from 'vitest';

import { scopedRule } from './__tests__/scoped-rule';
import { panelSource, tableSource } from './__tests__/part-sources';

/** The declarations of `selector` inside the `@media <query>` block of a component's scoped styles. */
function ruleWithin(source: string, query: string, selector: string): string | undefined {
  const css = (source.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
  const open = css.indexOf(`@media ${query} {`);
  if (open === -1) return undefined;
  let depth = 0;
  let end = open;
  for (let i = css.indexOf('{', open); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) {
      end = i;
      break;
    }
  }
  const block = css.slice(css.indexOf('{', open) + 1, end);
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return block.match(new RegExp(`(?:^|[{};])\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[1].trim();
}

describe('beside a list longer than the screen, the filters panel keeps «Clear» and «Apply» in view', () => {
  it('its footer sticks to the bottom of the screen, over what scrolls under it', () => {
    const foot = ruleWithin(panelSource, '(min-width: 834px)', '.data-table__drawer-foot');
    expect(foot).toMatch(/position: sticky; bottom: 0;/);
    expect(foot).toContain('background: var(--background);');
  });

  it('the table clips its corners without scrolling, so the footer sticks to the page’s scroller and not to the table', () => {
    for (const selector of ['.data-table', '.data-table__surface']) {
      const rule = scopedRule(tableSource, selector);
      expect(rule, selector).toContain('overflow: clip;');
      expect(rule, selector).not.toMatch(/overflow: (hidden|auto|scroll)/);
    }
  });

  it('whatever is brought into view in the panel stops over the footer and not behind it', () => {
    expect(ruleWithin(panelSource, '(min-width: 834px)', '.data-table__drawer-body :deep(*)')).toMatch(/scroll-margin-bottom: 6rem;/);
  });

  it('a box brought to the top of the panel keeps its focus ring in view', () => {
    expect(scopedRule(panelSource, '.data-table__drawer-body :deep(*)')).toBe('scroll-margin-top: 4px;');
  });

  it('a field that scrolls under the footer is painted under it: Ionic lifts its fields, and the panel keeps them in', () => {
    expect(scopedRule(panelSource, '.data-table__drawer-body')).toContain('isolation: isolate;');
  });
});
