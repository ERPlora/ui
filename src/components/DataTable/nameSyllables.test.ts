import { describe, expect, it } from 'vitest';

import { syllablesOf } from './nameSyllables';

const marked = (text: string): string => text.replaceAll('­', '·');

describe('syllablesOf', () => {
  it('puts a soft hyphen at each syllable of a Spanish text, with the patterns of its language', async () => {
    const syllables = await syllablesOf('es-ES');
    expect(marked(syllables('Comercializadora de Electrodomésticos SL'))).toBe('Co·mer·cia·li·za·do·ra de Elec·tro·do·més·ti·cos SL');
    expect(marked(syllables('Kaffeemaschinen Müller GmbH'))).toBe('Kaf·fee·mas·chi·nen Mü·ller GmbH');
  });

  it('breaks an English text as English does', async () => {
    const syllables = await syllablesOf('en');
    expect(marked(syllables('Wholesale distribution'))).toBe('Whole·sale dis·tri·b·u·tion');
  });

  it('a language the shell does not speak takes its fallback, English', async () => {
    const syllables = await syllablesOf('fr-FR');
    expect(marked(syllables('distribution'))).toBe('dis·tri·b·u·tion');
  });

  it('a short word, a figure or a code is left whole', async () => {
    const syllables = await syllablesOf('es');
    expect(syllables('Café B86567898 SL')).toBe('Café B86567898 SL');
  });
});
