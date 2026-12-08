// The name of the screen a list is on, as its menu entry says it in the person's language: what the download of a list
// whose table has no title of its own is called.
import { describe, expect, it } from 'vitest';

import { screenTitle } from './screen-title';
import type { SessionMenuSection } from './session';

const MENU: SessionMenuSection[] = [
  { id: 'panel', label: '', items: [{ path: '/dashboard/businesses', label: 'Negocios', icon: 'ion:storefront-outline' }] },
  {
    id: 'account',
    label: 'Cuenta',
    items: [
      { path: '/dashboard/billing', label: 'Facturación', icon: 'ion:card-outline' },
      { path: '/dashboard/billing/store', label: 'Tienda', icon: 'ion:bag-outline' },
    ],
  },
];

describe('screenTitle', () => {
  it('is the label of the menu entry that is the path', () => {
    expect(screenTitle(MENU, '/dashboard/businesses')).toBe('Negocios');
  });

  it('is the label of the entry that covers the path, the longest one', () => {
    expect(screenTitle(MENU, '/dashboard/businesses/b-1/members')).toBe('Negocios');
    expect(screenTitle(MENU, '/dashboard/billing/store/plans')).toBe('Tienda');
    expect(screenTitle(MENU, '/dashboard/billing/invoices')).toBe('Facturación');
  });

  it('is empty when no entry covers the path, nor one that only starts with the same letters', () => {
    expect(screenTitle(MENU, '/dashboard/businesses-old')).toBe('');
    expect(screenTitle([], '/dashboard/businesses')).toBe('');
  });
});
