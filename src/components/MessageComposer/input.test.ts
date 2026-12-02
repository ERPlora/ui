import { afterEach, describe, expect, it, vi } from 'vitest';

import { base64Of, enterSends } from './input';

const key = (fields: Partial<KeyboardEvent>) => ({ key: 'Enter', shiftKey: false, isComposing: false, ...fields }) as KeyboardEvent;

afterEach(() => vi.unstubAllGlobals());

describe('enterSends', () => {
  it('Enter sends; Shift+Enter, a composition or another key do not', () => {
    expect(enterSends(key({}))).toBe(true);
    expect(enterSends(key({ shiftKey: true }))).toBe(false);
    expect(enterSends(key({ isComposing: true }))).toBe(false);
    expect(enterSends(key({ key: 'a' }))).toBe(false);
  });

  it('on a touch screen Enter is a new line: the send button sends', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
    expect(enterSends(key({}))).toBe(false);
  });

  it('a browser that cannot say what its pointer is sends with Enter', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(enterSends(key({}))).toBe(true);
  });
});

describe('base64Of', () => {
  it('reads a file as base64, without the data: prefix', async () => {
    expect(await base64Of(new Blob(['hola'], { type: 'text/plain' }))).toBe('aG9sYQ==');
  });
});
