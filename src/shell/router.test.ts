import { flushPromises } from '@vue/test-utils';
import { createApp, inject, ref } from 'vue';
import { createMemoryHistory, createWebHistory, type Router, type RouterHistory } from 'vue-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const ionicCreateRouter = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@ionic/vue-router', async (importOriginal) => {
  const original = (await importOriginal()) as typeof import('@ionic/vue-router');
  return {
    ...original,
    createRouter: (...args: Parameters<typeof original.createRouter>) => {
      ionicCreateRouter.calls += 1;
      return original.createRouter(...args);
    },
  };
});

import { createShellSession, type SessionMe, type SessionStatus } from './session';
import { createShellRouter, HOME_ROUTE, NOT_FOUND_ROUTE, NOT_IN_APP_ROUTE } from './router';
import { applySurface } from './surface';

const Page = { template: '<div />' };

function me(user: SessionMe['user']): SessionMe {
  return { user, permissions: [], menu: [], apps: [], language: 'en' };
}

function setup(data: SessionMe | undefined, status: SessionStatus = 'live', loginPath?: string) {
  const sessionMe = ref<SessionMe | undefined>(data);
  const sessionStatus = ref<SessionStatus>(status);
  const redirect = vi.fn();
  const router = createShellRouter(
    [
      { path: '/', component: Page },
      { path: '/demo/items', name: 'items', component: Page, meta: { auth: true } },
    ],
    { session: createShellSession(sessionMe, sessionStatus), history: createMemoryHistory(), redirect, loginPath },
  );
  return { router, redirect, sessionMe, sessionStatus };
}

describe('createShellRouter', () => {
  it("is Ionic's router (IonRouterOutlet needs it to stack and animate pages)", () => {
    const before = ionicCreateRouter.calls;
    setup(me({ id: 'u1', label: 'Ana' }));
    expect(ionicCreateRouter.calls).toBe(before + 1);
  });

  it('keeps the app routes and appends the catch-all last (a 404 screen, not a redirect)', () => {
    const { router } = setup(me({ id: 'u1', label: 'Ana' }));
    const records = router.getRoutes();
    expect(records.map((r) => r.path)).toContain('/demo/items');
    expect(router.resolve('/demo/items').name).toBe('items');
    const missing = router.resolve('/tpv/whatever');
    expect(missing.name).toBe('not-found');
    expect(missing.meta.auth).toBe(true);
    expect(NOT_FOUND_ROUTE.path).toBe('/:pathMatch(.*)*');
  });

  // HOME_ROUTE loads its page lazily: the first load transforms HomePage and what it imports (AppPage, Ionic…),
  // ~0.7 s on an idle machine and past the 5 s of a test on a loaded one. Loaded
  // once here through the route's own loader, with its own limit, the test below times the routing only.
  beforeAll(async () => {
    await (HOME_ROUTE.component as () => Promise<unknown>)();
  }, 60_000);

  // After the login `safe_next` falls back to `/`: without a page there, a hub with no app opened
  // on the 404. The shell's Home is the hub's (`home: true`); the SaaS has its own landing.
  it("with home, serves the shell's Home at / behind a session, before the catch-all", async () => {
    const router = createShellRouter([{ path: '/demo/items', component: Page, meta: { auth: true } }], {
      session: createShellSession(ref<SessionMe | undefined>(me({ id: 'u1', label: 'Ana' })), ref<SessionStatus>('live')),
      history: createMemoryHistory(),
      redirect: vi.fn(),
      home: true,
    });
    expect(HOME_ROUTE.path).toBe('/');
    expect(router.resolve('/').name).toBe('home');
    expect(router.resolve('/').meta.auth).toBe(true);
    expect(router.resolve('/nowhere').name).toBe('not-found');
    await router.push('/');
    const component = router.currentRoute.value.matched[0].components?.default as { __name?: string };
    expect(component.__name).toBe('HomePage');
  });

  it('without home (the default, the SaaS), / is not the shell Home', () => {
    const router = createShellRouter([{ path: '/demo/items', component: Page, meta: { auth: true } }], {
      session: createShellSession(ref<SessionMe | undefined>(me({ id: 'u1', label: 'Ana' })), ref<SessionStatus>('live')),
      history: createMemoryHistory(),
      redirect: vi.fn(),
    });
    expect(router.hasRoute('home')).toBe(false);
    expect(router.resolve('/').name).toBe('not-found');
  });

  it('an app route at / wins over the shell Home', () => {
    const router = createShellRouter([{ path: '/', component: Page }], {
      session: createShellSession(ref<SessionMe | undefined>(me({ id: 'u1', label: 'Ana' })), ref<SessionStatus>('live')),
      history: createMemoryHistory(),
      redirect: vi.fn(),
      home: true,
    });
    const home = router.resolve('/');
    expect(home.name).toBeUndefined();
    expect(home.matched[0].components?.default).toBe(Page);
  });

  it('an unknown address keeps the URL and mounts the 404 page', async () => {
    const { router } = setup(me({ id: 'u1', label: 'Ana' }));
    await router.push('/sales?x=1');
    expect(router.currentRoute.value.fullPath).toBe('/sales?x=1');
    expect(router.currentRoute.value.name).toBe('not-found');
    // vue-router swaps the lazy loader for the loaded component once it navigated.
    const component = router.currentRoute.value.matched[0].components?.default as { __name?: string };
    expect(component.__name).toBe('NotFoundPage');
  });
});

describe('authGate', () => {
  it('lets anyone through a route that does not require a session', async () => {
    const { router, redirect } = setup(me(null));
    await router.push('/');
    expect(router.currentRoute.value.path).toBe('/');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('lets a signed-in person through a route with meta.auth', async () => {
    const { router, redirect } = setup(me({ id: 'u1', label: 'Ana' }));
    await router.push('/demo/items');
    expect(router.currentRoute.value.path).toBe('/demo/items');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('without a user, leaves the SPA for the login page with next= and cancels the navigation', async () => {
    const { router, redirect } = setup(me(null));
    await router.push('/');
    await router.push('/demo/items?q=a&page=2');
    expect(redirect).toHaveBeenCalledWith('/login?next=%2Fdemo%2Fitems%3Fq%3Da%26page%3D2');
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('the login path is configurable', async () => {
    const { router, redirect } = setup(me(null), 'live', '/admin/login/');
    await router.push('/nope');
    expect(redirect).toHaveBeenCalledWith('/admin/login/?next=%2Fnope');
  });

  it('a login URL with its own query gets next= appended with & (the SaaS login of a hub)', async () => {
    const { router, redirect } = setup(me(null), 'live', 'http://hub.localhost:8001/hub-login/?hub=a');
    await router.push('/demo/items?q=a');
    expect(redirect).toHaveBeenCalledWith('http://hub.localhost:8001/hub-login/?hub=a&next=%2Fdemo%2Fitems%3Fq%3Da');
  });

  it('waits for base.session.me before deciding (no login for a session still arriving)', async () => {
    const { router, redirect, sessionMe, sessionStatus } = setup(undefined, 'loading');
    let done = false;
    void router.push('/demo/items').then(() => (done = true));
    await flushPromises();
    expect(done).toBe(false);
    sessionMe.value = me({ id: 'u1', label: 'Ana' });
    sessionStatus.value = 'live';
    await flushPromises();
    expect(done).toBe(true);
    expect(router.currentRoute.value.path).toBe('/demo/items');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('defaults to a full-page redirect through window.location', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    const router = createShellRouter([{ path: '/demo/items', component: Page, meta: { auth: true } }], {
      session: createShellSession(ref<SessionMe | undefined>(me(null)), ref<SessionStatus>('live')),
      history: createMemoryHistory(),
    });
    await router.push('/demo/items');
    expect(assign).toHaveBeenCalledWith('/login?next=%2Fdemo%2Fitems');
    vi.unstubAllGlobals();
  });
});

// A deep link to a route that sells (`meta.webOnly`), on an app surface, keeps the address and mounts
// the neutral page instead.
describe('web-only routes', () => {
  afterEach(() => applySurface('web'));

  function setupStore() {
    return createShellRouter(
      [
        { path: '/businesses', name: 'businesses', component: Page, meta: { auth: true } },
        { path: '/store/:tab?', name: 'store', component: Page, meta: { auth: true, webOnly: true } },
      ],
      {
        session: createShellSession(ref<SessionMe | undefined>(me({ id: 'u1', label: 'Ana' })), ref<SessionStatus>('live')),
        history: createMemoryHistory(),
        redirect: vi.fn(),
      },
    );
  }

  it('open on the web', async () => {
    const router = setupStore();
    await router.push('/store/plans');
    expect(router.currentRoute.value.name).toBe('store');
  });

  it('on every app surface: the same address, the not-in-app page', async () => {
    for (const surface of ['desktop', 'mobile', 'account'] as const) {
      applySurface(surface);
      const router = setupStore();
      await router.push('/store/plans?hub=42#modules');
      expect(router.currentRoute.value.fullPath, surface).toBe('/store/plans?hub=42#modules');
      expect(router.currentRoute.value.name, surface).toBe('not-in-app');
    }
    const router = setupStore();
    applySurface('desktop');
    await router.push('/store');
    const component = router.currentRoute.value.matched[0].components?.default as { __name?: string };
    expect(component.__name).toBe('NotInAppPage');
  });

  it('routes that do not sell are untouched, and an unknown address is still the 404', async () => {
    applySurface('mobile');
    const router = setupStore();
    await router.push('/businesses');
    expect(router.currentRoute.value.name).toBe('businesses');
    await router.push('/nowhere');
    expect(router.currentRoute.value.name).toBe('not-found');
  });

  it('the not-in-app route is behind a session too and never catches an address by itself', () => {
    expect(NOT_IN_APP_ROUTE.meta?.auth).toBe(true);
    expect(NOT_IN_APP_ROUTE.name).toBe('not-in-app');
  });
});

/** The router installed in an app, and the navigation Ionic provides with it (`navManager`). */
async function navigationOf<T>(router: Router): Promise<T> {
  const app = createApp({ render: () => null });
  app.use(router);
  await router.isReady();
  return app.runWithContext(() => inject('navManager')) as T;
}

// Ionic stages what a navigation asks for (its direction) and reads it back once the router confirms it. A navigation
// the router turns down, such as a tap on the screen on view (the menu's «Home» on Home) or one a guard stops, must
// leave nothing staged: the next navigation took it as its own, and the outlet kept the page on view over the one it
// had just opened.
describe("Ionic's staged navigation", () => {
  interface NavManager {
    navigate: (options: { routerLink: string; routerDirection: string }) => void;
    getCurrentRouteInfo: () => { pathname: string; routerDirection?: string };
  }

  async function installed() {
    const { router, sessionMe } = setup(me({ id: 'u1', label: 'Ana' }));
    return { router, nav: await navigationOf<NavManager>(router), sessionMe };
  }

  it('a tap on the screen on view does not steer the next navigation', async () => {
    const { router, nav } = await installed();
    expect(router.currentRoute.value.path).toBe('/');
    nav.navigate({ routerLink: '/', routerDirection: 'root' });
    await flushPromises();
    await router.push('/demo/items');
    expect(nav.getCurrentRouteInfo()).toMatchObject({ pathname: '/demo/items', routerDirection: 'forward' });
  });

  it('a navigation a guard stops does not steer the next one', async () => {
    const { router, nav, sessionMe } = await installed();
    sessionMe.value = me(null);
    nav.navigate({ routerLink: '/demo/items', routerDirection: 'back' });
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/');
    sessionMe.value = me({ id: 'u1', label: 'Ana' });
    await router.push('/demo/items');
    expect(nav.getCurrentRouteInfo()).toMatchObject({ pathname: '/demo/items', routerDirection: 'forward' });
  });
});

// Ionic finds the screen of each history entry by its place from the first one it knows. A reload starts that count on
// the page loaded; a Back to the page under it, before that first entry, left the count one place off, so Ionic took the
// page loaded for the entry the browser was on, and a screen that then changed only its address (Home's «Activity» tab)
// took its place: after Forward, the next Back went on to Home's address with the app still on view. The whole walk is
// the Hub's browser test; the test DOM drops the entries ahead on a change of address, so Forward is not walked here.
describe("Ionic's count of the history after a reload", () => {
  interface NavManager {
    goBack: () => void;
    getLeavingRouteInfo: () => { pathname: string };
  }

  const routes = [
    { path: '/', component: Page },
    { path: '/demo/items', component: Page },
  ];
  let histories: RouterHistory[] = [];

  async function opened() {
    const history = createWebHistory();
    histories.push(history);
    const router = createShellRouter(routes, { session: createShellSession(ref(me({ id: 'u1', label: 'Ana' })), ref('live')), history });
    return { router, nav: await navigationOf<NavManager>(router) };
  }

  afterEach(() => {
    for (const history of histories) history.destroy();
    histories = [];
  });

  it('after a Back past the page loaded, Ionic is on the entry the browser is on, also once it changes its address', async () => {
    window.history.replaceState(null, '', '/');
    const before = await opened();
    await before.router.push('/demo/items');
    histories.pop()?.destroy();
    const { router, nav } = await opened();

    nav.goBack();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'));
    await flushPromises();
    expect(nav.getLeavingRouteInfo()).toMatchObject({ pathname: '/' });

    await router.replace({ path: '/', hash: '#activity' });
    expect(nav.getLeavingRouteInfo()).toMatchObject({ pathname: '/' });
  });
});
