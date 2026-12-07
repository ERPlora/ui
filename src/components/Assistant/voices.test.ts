import { describe, expect, it } from 'vitest';

import { languageOf } from './voices';

describe('languageOf', () => {
  it('is the language of the screen’s locale, its region left out', () => {
    expect([languageOf('es'), languageOf('es-ES'), languageOf('es-MX')]).toEqual(['es', 'es', 'es']);
    expect([languageOf('en'), languageOf('en-US'), languageOf('fr'), languageOf('')]).toEqual(['en', 'en', 'en', 'en']);
  });
});
