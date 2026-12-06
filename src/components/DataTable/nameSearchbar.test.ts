// The search boxes of a page that Django renders (erplora.com) are named by the same code as the panel's and the
// Hub's, and that page loads neither Vue nor vue-i18n: this module takes the element and its two texts, and imports
// nothing.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { FakeIonSearchbar } from '../../testing/ionicStandIns';
import { nameSearchbar } from './nameSearchbar';
import source from './nameSearchbar.ts?raw';

const settle = () => new Promise((r) => setTimeout(r, 0));

beforeAll(() => customElements.define('ion-searchbar', FakeIonSearchbar));
afterEach(() => document.body.replaceChildren());

describe('nameSearchbar', () => {
  it('names the input and the clear button of the searchbar it is given, and of no other', async () => {
    const [named, other] = [document.createElement('ion-searchbar'), document.createElement('ion-searchbar')];
    document.body.append(other, named);

    nameSearchbar(named, () => 'Buscar apps', () => 'Borrar búsqueda');
    await settle();

    const names = (bar: Element) => [...bar.children].map((part) => part.getAttribute('aria-label'));
    expect(names(named)).toEqual(['Buscar apps', 'Borrar búsqueda']);
    expect(names(other)).toEqual(['search text', 'reset']);
  });

  it('gives the clear button, which is only its icon, its name as its title, and the input none', async () => {
    const bar = document.createElement('ion-searchbar');
    document.body.append(bar);

    nameSearchbar(bar, () => 'Buscar apps', () => 'Borrar búsqueda');
    await settle();

    expect([...bar.children].map((part) => part.getAttribute('title'))).toEqual([null, 'Borrar búsqueda']);
  });

  it('imports nothing, so a page without Vue does not load it to name its search box', () => {
    expect(source).toContain('export function nameSearchbar');
    expect(source).not.toMatch(/^\s*(?:import|export [^\n]* from)\b/m);
  });
});
