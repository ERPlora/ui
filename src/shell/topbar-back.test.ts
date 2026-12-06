// Where the topbar's Back goes and how it gets there: the screen it hangs from, read off the routes, and Ionic's own
// way back, out of the screen in one go and without stacking a second copy of a screen in the browser's history.
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { goBack, type IonicNavigation, landing, parentPath } from './topbar-back';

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

/** Ionic's router (`navManager`), recording what it was asked; it can go back `reach` entries, the ones it has seen. */
function ionic(reach: number) {
  const calls: string[] = [];
  const nav = {
    calls,
    canGoBack: vi.fn((deep = 1) => deep <= reach),
    goBack: vi.fn(() => void calls.push('back')),
    handleNavigate: vi.fn((to, action, direction) => void calls.push(`${action}:${direction}:${String(to)}`)),
    go: (delta: number) => void calls.push(`go:${delta}`),
  } satisfies IonicNavigation & Record<string, unknown>;
  return nav;
}

/** One entry down the history, onto `previous`: no entry below is this screen. */
const oneDown = (nav: ReturnType<typeof ionic>, previous: string | undefined) => ({ homePath: '/', previous, steps: 1, go: nav.go });

describe('goBack: how Back gets there', () => {
  it('steps back onto the entry below when it already is the screen it goes to: no second copy in the history', () => {
    const nav = ionic(0);
    goBack(nav, '/', oneDown(nav, '/'));
    goBack(nav, '/demo/items', oneDown(nav, '/demo/items'));
    expect(nav.calls).toEqual(['back', 'back']);
  });

  it('below the root of an app, back to the screen it came down from', () => {
    const nav = ionic(Infinity);
    goBack(nav, '/demo/items', oneDown(nav, '/'));
    expect(nav.calls).toEqual(['back']);
  });

  it('with nothing it came down from (a link, a reload, the side menu), to the screen it hangs from, in place of this one', () => {
    const nav = ionic(0);
    goBack(nav, '/demo/items', oneDown(nav, undefined));
    expect(nav.calls).toEqual(['pop:back:/demo/items']);
  });

  it('the root of an app goes Home, whatever screen it was opened from («My apps» from another app)', () => {
    const nav = ionic(Infinity);
    goBack(nav, '/', oneDown(nav, '/customer/customers'));
    expect(nav.calls).toEqual(['pop:back:/']);
  });
});

/** A window whose history holds these addresses, the last one on view, as the browser lists them (the Navigation API). */
function browser(addresses: string[]) {
  return {
    history: { state: { back: addresses.at(-2) ?? null } },
    navigation: {
      entries: () => addresses.map((address) => ({ url: new URL(address, 'https://hub.test').href })),
      currentEntry: { index: addresses.length - 1 },
    },
  };
}

describe("landing: how far down the browser's history Back goes", () => {
  it('one entry down when the entry below is another screen', () => {
    expect(landing(browser(['/', '/demo/items']))).toEqual({ steps: 1, previous: '/' });
  });

  it('past the entries below that are still this screen: the same path with another query or hash', () => {
    const history = ['/demo/items', '/demo/items/0190a', '/demo/items/0190a?open=1', '/demo/items/0190a#notes', '/demo/items/0190a'];
    expect(landing(browser(history))).toEqual({ steps: 4, previous: '/demo/items' });
  });

  it('names the screen it lands on by its path, whatever that screen keeps in its query (a list and its search)', () => {
    expect(landing(browser(['/demo/items?search=ana', '/demo/items/0190a']))).toEqual({ steps: 1, previous: '/demo/items' });
  });

  it('with only this screen below (opened from a link), past all of it onto nothing', () => {
    expect(landing(browser(['/demo/items/0190a?open=1', '/demo/items/0190a']))).toEqual({ steps: 2, previous: undefined });
  });

  it("without the browser's list of entries, one entry down, onto vue-router's `history.state.back`", () => {
    expect(landing({ history: { state: { back: '/demo/items?search=ana' } } })).toEqual({ steps: 1, previous: '/demo/items' });
    expect(landing({ history: { state: null } })).toEqual({ steps: 1, previous: undefined });
  });
});

describe('goBack: out of the screen in one go, past what opening and closing a record on it left in the history', () => {
  /** The router walked through these addresses; Back asked for `to` from the last one. */
  async function backFrom(addresses: string[], to: string, nav: ReturnType<typeof ionic>) {
    for (const address of addresses) await router.push(address);
    goBack(nav, to, { homePath: '/', ...landing(browser(addresses)), go: (delta) => router.go(delta) });
  }
  const onView = () => router.currentRoute.value.fullPath;

  it('the root of an app opened from Home lands on Home, with no second copy of it', async () => {
    const nav = ionic(0);
    await backFrom(['/', '/demo/items', '/demo/items?open=1', '/demo/items'], '/', nav);
    await vi.waitFor(() => expect(onView()).toBe('/'));
    expect(nav.calls).toEqual([]);
  });

  it('a detail lands on the list it hangs from, as the list was', async () => {
    const nav = ionic(0);
    await backFrom(['/demo/items?search=ana', '/demo/items/0190a', '/demo/items/0190a?open=1', '/demo/items/0190a'], '/demo/items', nav);
    await vi.waitFor(() => expect(onView()).toBe('/demo/items?search=ana'));
  });

  it('a detail lands on the screen it came down from, past every entry of its own', async () => {
    const nav = ionic(Infinity);
    await backFrom(['/customer/customers/0190b', '/demo/items/0190a', '/demo/items/0190a#notes', '/demo/items/0190a'], '/demo/items', nav);
    await vi.waitFor(() => expect(onView()).toBe('/customer/customers/0190b'));
    expect(nav.canGoBack).toHaveBeenCalledWith(3);
  });

  it('when Ionic has not seen that far down (a reload), to the screen it hangs from, in place of this one', async () => {
    const nav = ionic(1);
    await backFrom(['/customer/customers/0190b', '/demo/items/0190a', '/demo/items/0190a?open=1', '/demo/items/0190a'], '/demo/items', nav);
    expect(nav.calls).toEqual(['pop:back:/demo/items']);
  });

  it('with only this screen below it (opened from a link), to the screen it hangs from, in place of this one', async () => {
    const nav = ionic(1);
    await backFrom(['/demo/items/0190a?open=1', '/demo/items/0190a'], '/demo/items', nav);
    expect(nav.calls).toEqual(['pop:back:/demo/items']);
  });
});
