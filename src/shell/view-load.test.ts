// Through the real shell router: after a deploy, a tap on a screen whose hashed chunk is gone must never do nothing.
import { flushPromises } from '@vue/test-utils';
import { ref } from 'vue';
import { createMemoryHistory, type RouteRecordRaw } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => vi.fn());
vi.mock('./toast', () => ({ toast }));

import { createShellRouter } from './router';
import { failedFileOf, reloadAfresh } from './view-load';
import { createShellSession, type SessionMe, type SessionStatus } from './session';

const Page = { template: '<div />' };

/** Chromium's words for a module file that never arrived (a 404 after a deploy, or a network that dropped). */
const lostChunk = () =>
  new TypeError('Failed to fetch dynamically imported module: http://localhost:3000/static/spa/assets/VerifactuPage-0ld.js');

function me(): SessionMe {
  return { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [], language: 'en' };
}

/** A session with one app, VeriFactu, whose screens live under `/verifactu`. */
function withVerifactu(): SessionMe {
  return {
    ...me(),
    menu: [{ id: 'verifactu', label: 'VeriFactu', items: [{ path: '/verifactu', label: 'Records', icon: 'ion:list-outline' }] }],
    apps: [{ label: 'verifactu', state: 'on' }],
  };
}

/** The check of the file: the server answers (a 404 after a deploy), or the network does not. */
const answers = (status = 404) => vi.fn(async () => ({ status }) as Response);
const noAnswer = () => vi.fn(async (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch')));

function setup(failure: () => unknown = lostChunk, extra: RouteRecordRaw[] = [], session: SessionMe = me()) {
  const redirect = vi.fn();
  const router = createShellRouter(
    [
      { path: '/', component: Page, meta: { auth: true } },
      { path: '/verifactu', component: () => Promise.reject(failure()), meta: { auth: true } },
      { path: '/sale/charge', component: () => Promise.reject(failure()), meta: { auth: true } },
      ...extra,
    ],
    {
      session: createShellSession(ref<SessionMe | undefined>(session), ref<SessionStatus>('live')),
      history: createMemoryHistory(),
      redirect,
      home: true,
    },
  );
  return { router, redirect };
}

/** A tap that navigates inside the open hub (a tile, the side menu, a link, a page's own `push`). */
async function tap(router: ReturnType<typeof setup>['router'], to: string): Promise<void> {
  await router.push(to).catch(() => undefined);
  await flushPromises();
}

/** The screen it was on is kept, and one toast that stays says the page could not open, with a Retry it returns. */
function keptAndSaidSo({ router, redirect }: ReturnType<typeof setup>): { run: () => void } {
  expect(redirect).not.toHaveBeenCalled();
  expect(router.currentRoute.value.path).toBe('/');
  expect(toast).toHaveBeenCalledOnce();
  const { message, tone, duration, id, action } = toast.mock.calls[0][0];
  expect(message).toBe('Could not open that page. Check the connection and try again.');
  expect(tone).toBe('error');
  expect(duration).toBe(0);
  expect(id).toBe('view-load-failed');
  expect(action.label).toBe('Retry');
  return action;
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  document.documentElement.lang = 'en';
  vi.stubGlobal('fetch', answers());
});

afterEach(() => {
  toast.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('a screen whose file is gone after a deploy', () => {
  it('opens in a fresh document, which gets the new names, instead of doing nothing', async () => {
    const { router, redirect } = setup();
    await router.push('/');
    await tap(router, '/verifactu');
    expect(redirect).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith('/verifactu');
    expect(toast).not.toHaveBeenCalled();
  });

  it('asks the server for the very file that failed, uncached, before leaving the screen', async () => {
    const check = answers();
    vi.stubGlobal('fetch', check);
    const { router } = setup();
    await router.push('/');
    await tap(router, '/verifactu');
    expect(check).toHaveBeenCalledOnce();
    expect(check).toHaveBeenCalledWith('http://localhost:3000/static/spa/assets/VerifactuPage-0ld.js', {
      method: 'HEAD',
      cache: 'no-store',
      mode: 'no-cors',
    });
  });

  // In development Vite serves each screen from its source, on its own origin (`…/pages/CustomerListPage.vue`).
  it.each([
    ['Chromium', 'Failed to fetch dynamically imported module: https://a.erplora.com/static/spa/assets/A-1x.js', 'https://a.erplora.com/static/spa/assets/A-1x.js'],
    ['Firefox', 'error loading dynamically imported module: https://a.erplora.com/static/spa/assets/A-1x.js', 'https://a.erplora.com/static/spa/assets/A-1x.js'],
    ['Vite (CSS)', 'Unable to preload CSS for /static/spa/assets/A-1x.css', '/static/spa/assets/A-1x.css'],
    ['Vite dev', 'Failed to fetch dynamically imported module: http://localhost:5438/static/spa/apps/customer/frontend/pages/CustomerListPage.vue', 'http://localhost:5438/static/spa/apps/customer/frontend/pages/CustomerListPage.vue'],
    ['Safari', 'Importing a module script failed.', undefined],
  ])('reads the failed file out of the %s message', (_engine, message, file) => {
    expect(failedFileOf(new TypeError(message))).toBe(file);
  });

  it('Safari names no file: it asks for the address of the screen instead', async () => {
    const check = answers(200);
    vi.stubGlobal('fetch', check);
    const { router, redirect } = setup(() => new TypeError('Importing a module script failed.'));
    await router.push('/');
    await tap(router, '/verifactu');
    expect(check).toHaveBeenCalledWith('/verifactu', { method: 'HEAD', cache: 'no-store', mode: 'no-cors' });
    expect(redirect).toHaveBeenCalledWith('/verifactu');
  });

  // A flaky network leaves the browser «online». A fresh document there would be the browser's error page,
  // or a blank first screen, with no way back to the till.
  it('a flaky network the browser still calls online: keeps the screen and says so, never a fresh document', async () => {
    vi.stubGlobal('fetch', noAnswer());
    const shell = setup();
    await shell.router.push('/');
    await tap(shell.router, '/verifactu');
    keptAndSaidSo(shell);
  });

  it('a check that never answers: after 5 s it stays and says so, never waits for ever', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const { router, redirect } = setup();
    await router.push('/');
    await tap(router, '/verifactu');
    expect(toast).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(4999);
    expect(toast).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(redirect).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledOnce();
  });

  it('Retry asks again: still no answer, it stays and says so again; with one, the screen opens afresh', async () => {
    const check = noAnswer();
    vi.stubGlobal('fetch', check);
    const { router, redirect } = setup();
    await router.push('/');
    await tap(router, '/verifactu');
    toast.mock.calls[0][0].action.run();
    await flushPromises();
    expect(redirect).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledTimes(2);
    expect(toast.mock.calls[1][0].id).toBe('view-load-failed');

    check.mockResolvedValue({ status: 200 } as Response);
    toast.mock.calls[1][0].action.run();
    await flushPromises();
    expect(redirect).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith('/verifactu');
  });

  it('names the app when the screen is one of its apps, as «My apps» names it', async () => {
    vi.stubGlobal('fetch', noAnswer());
    const { router } = setup(lostChunk, [], withVerifactu());
    await router.push('/');
    await tap(router, '/verifactu');
    expect(toast.mock.calls[0][0].message).toBe('Could not open VeriFactu. Check the connection and try again.');
    toast.mockReset();
    document.documentElement.lang = 'es';
    await tap(router, '/sale/charge');
    expect(toast.mock.calls[0][0].message).toBe('No se ha podido abrir esa página. Comprueba la conexión e inténtalo de nuevo.');
  });

  it("never names a section of the menu that is not an app (the hub's own screens)", async () => {
    vi.stubGlobal('fetch', noAnswer());
    const session = withVerifactu();
    session.menu.push({ id: 'base', label: 'My business', items: [{ path: '/settings', label: 'Settings', icon: 'ion:cog' }] });
    const { router } = setup(lostChunk, [{ path: '/settings', component: () => Promise.reject(lostChunk()) }], session);
    await router.push('/');
    await tap(router, '/settings');
    expect(toast.mock.calls[0][0].message).toBe('Could not open that page. Check the connection and try again.');
  });

  it('keeps what the tap asked for: the query and the fragment travel with it (Tables › «Charge»)', async () => {
    const { router, redirect } = setup();
    await router.push('/');
    await tap(router, '/sale/charge?ticket=7#pay');
    expect(redirect).toHaveBeenCalledWith('/sale/charge?ticket=7#pay');
  });

  // Each engine words it its own way, and Vite's preload helper adds one for the stylesheet half of a chunk.
  it.each([
    ['Chromium', 'Failed to fetch dynamically imported module: http://localhost:3000/static/spa/assets/A-1.js'],
    ['Firefox', 'error loading dynamically imported module: http://localhost:3000/static/spa/assets/A-1.js'],
    ['Safari', 'Importing a module script failed.'],
    ['Vite (CSS)', 'Unable to preload CSS for /static/spa/assets/A-1.css'],
  ])('recognises %s wording', async (_engine, message) => {
    const { router, redirect } = setup(() => new TypeError(message));
    await router.push('/');
    await tap(router, '/verifactu');
    expect(redirect).toHaveBeenCalledWith('/verifactu');
  });

  it('offline: keeps the screen it is on and says so, with a Retry that opens it afresh once back online (never silent)', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const shell = setup();
    await shell.router.push('/');
    await tap(shell.router, '/verifactu');
    const action = keptAndSaidSo(shell);
    // A retry inside the SPA cannot work (the browser keeps a failed module import failed for the life of the
    // document): back online, Retry opens the screen in a fresh document.
    online.mockReturnValue(true);
    action.run();
    await flushPromises();
    expect(shell.redirect).toHaveBeenCalledWith('/verifactu');
  });

  it('says it in the language of the page', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    document.documentElement.lang = 'es';
    const { router } = setup();
    await router.push('/');
    await tap(router, '/verifactu');
    const { message, action } = toast.mock.calls[0][0];
    expect(message).toBe('No se ha podido abrir esa página. Comprueba la conexión e inténtalo de nuevo.');
    expect(action.label).toBe('Reintentar');
  });

  it('never opens an address outside this hub: it stays, says so, and Retry reloads where the person is', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, href: window.location.href, reload });
    const { router, redirect } = setup(lostChunk, [{ path: '/:any(.*)*', component: () => Promise.reject(lostChunk()) }]);
    await router.push('/');
    await tap(router, '//evil.example/steal');
    expect(redirect).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledOnce();
    toast.mock.calls[0][0].action.run();
    expect(redirect).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledOnce();
  });

  it("a screen whose own code throws is not reloaded (a fresh document runs the same code): the error stays loud", async () => {
    const bug = new Error('VerifactuPage: cannot read properties of undefined');
    const { router, redirect } = setup(() => bug);
    await router.push('/');
    await tap(router, '/verifactu');
    expect(redirect).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(bug);
  });

  it('the first screen of the document is left as it was: no reload from here, and the error stays in the console', async () => {
    const { router, redirect } = setup();
    await router.push('/verifactu').catch(() => undefined);
    await flushPromises();
    expect(redirect).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('dynamically imported') }));
  });
});

// Past the router, a screen loads some pieces only when they are needed (the reader of a PDF in a file's viewer). After
// a deploy the old one is gone just the same, and the page itself is what has to load again, never a «damaged file».
describe('a piece a screen loads on demand, gone after a deploy', () => {
  const lostReader = () =>
    new TypeError('Failed to fetch dynamically imported module: http://localhost:3000/static/spa/assets/pdf.worker-0ld.js');

  function stubReload() {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, href: window.location.href, reload });
    return reload;
  }

  it('loads the page again once the server answers for that very file', async () => {
    const check = answers();
    vi.stubGlobal('fetch', check);
    const reload = stubReload();
    await expect(reloadAfresh(lostReader())).resolves.toBe(true);
    expect(check).toHaveBeenCalledWith('http://localhost:3000/static/spa/assets/pdf.worker-0ld.js', {
      method: 'HEAD',
      cache: 'no-store',
      mode: 'no-cors',
    });
    expect(reload).toHaveBeenCalledOnce();
  });

  it('without an answer the page stays as it is, for the screen to say the file did not arrive', async () => {
    vi.stubGlobal('fetch', noAnswer());
    const reload = stubReload();
    await expect(reloadAfresh(lostReader())).resolves.toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('offline it does not even ask the server, and the page stays', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const check = answers();
    vi.stubGlobal('fetch', check);
    const reload = stubReload();
    await expect(reloadAfresh(lostReader())).resolves.toBe(false);
    expect(check).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});
