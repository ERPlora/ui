// Every text of a bubble (the message, who writes and the time, a link) must reach WCAG AA (4.5:1) on its bubble, in
// light and dark, with the shell's theme and every optional palette, read from the real stylesheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { colour, componentCss, contrast, declaration, themes, vars } from '../__tests__/themeContrast';

const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'SupportChatMessage.vue'));
const CUSTOMER = vars(css, '.support-chat-message');
const BUBBLES = { customer: CUSTOMER, agent: { ...CUSTOMER, ...vars(css, '.support-chat-message--agent') } };
const INKS = ['--bubble-text', '--bubble-muted', '--bubble-link'];

describe('SupportChatMessage colours', () => {
  it('paints the bubble and its texts with the colours measured below', () => {
    const of = (part: string, property: string) => declaration(css, `.support-chat-message__${part}`, property);
    expect([of('bubble', 'background'), of('bubble', 'color')]).toEqual(['var(--bubble)', 'var(--bubble-text)']);
    expect([of('author', 'color'), of('time', 'color'), of('file-size', 'color')]).toEqual(Array(3).fill('var(--bubble-muted)'));
    expect([of('text a', 'color'), of('file', 'color')]).toEqual(Array(2).fill('var(--bubble-link)'));
  });

  for (const theme of themes()) {
    it(`every text reaches AA (4.5:1) on its bubble — ${theme.name}`, () => {
      const failures = Object.entries(BUBBLES).flatMap(([who, bubble]) => {
        const scope = { ...theme.scope, ...bubble };
        return INKS.flatMap((ink) => {
          const ratio = contrast(colour(`var(${ink})`, scope), colour('var(--bubble)', scope));
          return ratio < 4.5 ? [`${who} ${ink}: ${ratio.toFixed(2)}:1`] : [];
        });
      });
      expect(failures, failures.join('; ')).toEqual([]);
    });
  }
});
