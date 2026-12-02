// Where the topbar's Back goes and how it gets there: the screen it hangs from, read off the routes, and Ionic's own
// way back, without stacking a second copy of a screen in the browser's history.
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { goBack, type IonicNavigation, parentPath } from './topbar-back';

const SCREEN = { template: '<div />' };

let router: Router;

beforeEach(() => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: SCREEN },
      { path: '/customer/customers', component: SCREEN },
      { path: '/customer/customers/:id', component: SCREEN },
      { path: '/demo/items', component: SCREEN },
      { path: '/demo/items/new', component: SCREEN },
      { path: '/demo/items/:id', component: SCREEN },
      { path: '/demo/items/:id/edit', component: SCREEN },
      { path: '/demo/items/:id/history/:entry?', component: SCREEN },
      { path: '/inventory', redirect: '/inventory/dashboard' },
      { path: '/inventory/dashboard', component: SCREEN },
      { path: '/inventory/products', component: SCREEN },
      { path: '/employees', component: SCREEN },
      { path: '/employees/:person', component: SCREEN },
      { path: '/employees/roles/:role', component: SCREEN },
      { path: '/settings', component: SCREEN },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: SCREEN },
    ],
  });
});

const parentOf = (path: string) => parentPath(router, router.resolve(path), '/');

describe('parentPath: the screen a screen hangs from', () => {
  it('the root of an app, and a screen of the platform, hang from Home', () => {
    expect(parentOf('/customer/customers')).toBe('/');
    expect(parentOf('/settings')).toBe('/');
  });

  it('a detail, a new one and a sub-page hang from their list', () => {
    expect(parentOf('/customer/customers/0190a')).toBe('/customer/customers');
    expect(parentOf('/demo/items/new')).toBe('/demo/items');
    expect(parentOf('/employees/ana')).toBe('/employees');
  });

  it('an edit page hangs from its own detail, with the same id', () => {
    expect(parentOf('/demo/items/0190a/edit')).toBe('/demo/items/0190a');
  });

  it('a route whose last part may be left out still hangs from the screen above it', () => {
    expect(parentOf('/demo/items/0190a/history')).toBe('/demo/items/0190a');
  });

  it('skips an address that only hands over to another screen (a redirect)', () => {
    expect(parentOf('/inventory/products')).toBe('/');
    expect(parentOf('/inventory/dashboard')).toBe('/');
  });

  it('never takes a word of the address for an id: «roles» is no person', () => {
    expect(parentOf('/employees/roles/hub_employee')).toBe('/employees');
  });

  it('an address the hub does not have (its 404) hangs from Home', () => {
    expect(parentOf('/ghost/where')).toBe('/');
  });

  it("follows the shell's own Home", () => {
    expect(parentPath(router, router.resolve('/settings'), '/dashboard')).toBe('/dashboard');
  });
});

/** Ionic's router (`navManager`), recording what it was asked. */
function ionic(canGoBack: boolean): IonicNavigation & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    canGoBack: vi.fn(() => canGoBack),
    goBack: vi.fn(() => void calls.push('back')),
    handleNavigate: vi.fn((to, action, direction) => void calls.push(`${action}:${direction}:${String(to)}`)),
  };
}

describe('goBack: how Back gets there', () => {
  it('steps back onto the entry below when it already is the screen it goes to: no second copy in the history', () => {
    const nav = ionic(false);
    goBack(nav, '/', { homePath: '/', previous: '/' });
    goBack(nav, '/demo/items', { homePath: '/', previous: '/demo/items' });
    expect(nav.calls).toEqual(['back', 'back']);
  });

  it('below the root of an app, back to the screen it came down from', () => {
    const nav = ionic(true);
    goBack(nav, '/demo/items', { homePath: '/', previous: '/' });
    expect(nav.calls).toEqual(['back']);
  });

  it('with nothing it came down from (a link, a reload, the side menu), to the screen it hangs from, in place of this one', () => {
    const nav = ionic(false);
    goBack(nav, '/demo/items', { homePath: '/', previous: undefined });
    expect(nav.calls).toEqual(['pop:back:/demo/items']);
  });

  it('the root of an app goes Home, whatever screen it was opened from («My apps» from another app)', () => {
    const nav = ionic(true);
    goBack(nav, '/', { homePath: '/', previous: '/customer/customers' });
    expect(nav.calls).toEqual(['pop:back:/']);
  });
});
