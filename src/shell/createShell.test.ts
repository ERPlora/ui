import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { h, nextTick, ref } from 'vue';
import { createMemoryHistory } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => [] as Array<[string, unknown?]>);

vi.mock('./boot/trusted-types.boot', () => ({
  installTrustedTypesPolicy: (...args: unknown[]) => calls.push(['installTrustedTypesPolicy', args]),
}));
vi.mock('ionicons', () => ({ addIcons: (icons: unknown) => calls.push(['addIcons', icons]) }));
const device = vi.hoisted(() => ({ ios: false }));
vi.mock('./boot/keyboard-fit', () => ({
  isIos: () => device.ios,
  fitTheAppAboveTheKeyboard: (win: unknown) => calls.push(['fitTheAppAboveTheKeyboard', win]),
}));
vi.mock('./theme', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  bootTheme: (options: unknown) => calls.push(['bootTheme', options]),
}));
vi.mock('@ionic/vue', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  IonicVue: { install: (_app: unknown, config: unknown) => calls.push(['IonicVue', config]) },
}));

import { createShell, type CreateShellOptions } from './createShell';
import { ION_ICONS } from './icons';
import { SESSION_KEY, type SessionMe, type SessionStatus } from './session';
import { SHELL_CONFIG_KEY } from './shell-config';
import { applySurface, IN_APP_CLASS } from './surface';
import { USER_MENU_KEY } from './user-menu';

function me(language = 'es'): SessionMe {
  return { user: { id: 'u1', label: 'Ana' }, permissions: ['*'], menu: [], apps: [], language };
}

async function boot(language = 'es', extra: Partial<CreateShellOptions> = {}) {
  const session = ref<SessionMe | undefined>(me(language));
  const status = ref<SessionStatus>('live');
  const shell = await createShell({
    routes: [{ path: '/demo/items', component: { template: '<div />' }, meta: { auth: true } }],
    session,
    status,
    homePath: '/demo/items',
    messages: { en: { demo: { title: 'Items' } }, es: { demo: { title: 'Artículos' } } },
    history: createMemoryHistory(),
    ...extra,
  });
  return { ...shell, session, status };
}

beforeEach(() => {
  calls.length = 0;
});

const provides = (app: { _context: { provides: unknown } }) => app._context.provides as Record<symbol, unknown>;

afterEach(() => {
  applySurface('web');
});

describe('createShell', () => {
  it('boots in order: policy, icons, Ionic, theme', async () => {
    await boot();
    expect(calls.map(([name]) => name)).toEqual(['installTrustedTypesPolicy', 'addIcons', 'IonicVue', 'bootTheme']);
  });

  it('stops a tap on an ion-button the moment it is turned off, before Ionic paints it', async () => {
    await boot();
    const host = document.createElement('ion-button') as HTMLElement & { disabled?: boolean };
    document.body.append(host);
    let taps = 0;
    host.addEventListener('click', () => (taps += 1));
    host.disabled = true;
    host.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    host.remove();
    expect(taps).toBe(0);
  });

  it('stops the repeat of a tablet tap that lands on what the first tap put under the finger', async () => {
    await boot();
    const [add, next] = [document.createElement('button'), document.createElement('button')];
    document.body.append(add, next);
    let reached = 0;
    next.addEventListener('click', () => (reached += 1));
    [
      [add, 1000],
      [next, 1150],
    ].forEach(([el, at]) => {
      const tap = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1, clientX: 600, clientY: 400 });
      Object.defineProperties(tap, { pointerType: { value: 'touch' }, timeStamp: { value: at } });
      (el as HTMLElement).dispatchEvent(tap);
    });
    add.remove();
    next.remove();
    expect(reached).toBe(0);
  });

  it('stops a tap inside a dialog Ionic is closing, which still takes taps while it slides away', async () => {
    await boot();
    const dialog = document.createElement('ion-modal');
    const add = dialog.appendChild(document.createElement('button'));
    document.body.append(dialog);
    let taps = 0;
    add.addEventListener('click', () => (taps += 1));
    dialog.dispatchEvent(new CustomEvent('willDismiss', { bubbles: true, composed: true }));
    add.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 }));
    dialog.remove();
    expect(taps).toBe(0);
  });

  it("gives back the keyboard's room under the page when a field is left before Ionic listens for it", async () => {
    await boot();
    vi.useFakeTimers();
    const content = document.body.appendChild(document.createElement('ion-content'));
    const box = content.appendChild(document.createElement('ion-textarea')).appendChild(document.createElement('textarea'));
    box.focus();
    content.style.setProperty('--keyboard-offset', '290px');
    box.blur();
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    const room = content.style.getPropertyValue('--keyboard-offset');
    content.remove();
    expect(room).toBe('0px');
  });

  it('opens the long list of a field low on the screen over the field, never squeezed into a strip at its foot', async () => {
    await boot();
    const screen = vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(720);
    const products = document.body.appendChild(document.createElement('ion-select'));
    vi.spyOn(products, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 600, 400, 56));
    const list = document.body.appendChild(document.createElement('ion-popover'));
    list.className = 'select-popover';
    Object.assign(list, { event: { target: products, detail: { ionShadowTarget: products } } });
    list.dispatchEvent(new CustomEvent('ionPopoverWillPresent', { bubbles: true, composed: true }));
    products.remove();
    list.remove();
    screen.mockRestore();
    expect(list.style.getPropertyValue('--max-height')).toBe('568px');
  });

  it('makes a select read its options again when the text of one changes in place, as a change of language does', async () => {
    await boot();
    const order = document.body.appendChild(document.createElement('ion-select'));
    const text = order.appendChild(document.createElement('ion-select-option')).appendChild(document.createTextNode('Últimas tocadas primero'));
    // Ionic's first paint adds a hidden input to the select: what follows must not be that.
    await new Promise((settled) => setTimeout(settled, 50));
    const touched: MutationRecord[] = [];
    const watcher = new MutationObserver((records) => touched.push(...records));
    watcher.observe(order, { childList: true });
    text.data = 'Last touched';
    await new Promise((settled) => setTimeout(settled, 20));
    watcher.disconnect();
    order.remove();
    expect(touched.length).toBeGreaterThan(0);
  });

  it('hands the Trusted Types policy the script origins the project trusts; none by default', async () => {
    const scriptOrigins = () => (calls.find(([name]) => name === 'installTrustedTypesPolicy')?.[1] as unknown[])[2];
    await boot();
    expect(scriptOrigins()).toEqual([]);
    calls.length = 0;
    await boot('es', { trustedScriptOrigins: ['https://js.stripe.com'] });
    expect(scriptOrigins()).toEqual(['https://js.stripe.com']);
  });

  it('registers every Ionicons icon of the shell so ion-icon name= paints offline and under the CSP', async () => {
    await boot();
    expect(calls.find(([name]) => name === 'addIcons')?.[1]).toBe(ION_ICONS);
  });

  it('pins IonicVue to ios mode with swipe-back off', async () => {
    await boot();
    expect(calls.find(([name]) => name === 'IonicVue')?.[1]).toEqual({ mode: 'ios', swipeBackEnabled: false });
    expect(calls.map(([name]) => name)).not.toContain('fitTheAppAboveTheKeyboard');
  });

  it("on an iPhone or an iPad the app fits above the keyboard, and Ionic's guess of the keyboard stays out", async () => {
    device.ios = true;
    try {
      await boot();
    } finally {
      device.ios = false;
    }
    expect(calls.find(([name]) => name === 'IonicVue')?.[1]).toEqual({ mode: 'ios', swipeBackEnabled: false, scrollAssist: false });
    expect(calls.find(([name]) => name === 'fitTheAppAboveTheKeyboard')?.[1]).toBe(window);
  });

  it('returns the app NOT mounted (the entry mounts after router.isReady()) and its router', async () => {
    const { app, router } = await boot();
    expect(app._container).toBeNull();
    expect(app.config.globalProperties.$router).toBe(router);
    expect(router.resolve('/demo/items').meta.auth).toBe(true);
    expect(router.resolve('/no/such/page').name).toBe('not-found');
  });

  it('provides the session and the shell config app-wide', async () => {
    const { app } = await boot();
    const provides = app._context.provides as Record<symbol, unknown>;
    const session = provides[SESSION_KEY as symbol] as { user: { value: unknown } };
    expect(session.user.value).toEqual({ id: 'u1', label: 'Ana' });
    expect(provides[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items' });
  });

  it('speaks the session language, with the app catalogues merged, and follows it live', async () => {
    const { app, session } = await boot('es');
    const t = app.config.globalProperties.$t as (key: string) => string;
    expect(t('topbar.back')).toBe('Atrás');
    expect(t('demo.title')).toBe('Artículos');
    expect(document.documentElement.lang).toBe('es');
    session.value = me('en');
    await nextTick();
    expect(t('demo.title')).toBe('Items');
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('createShell: surface, contrast and user menu', () => {
  it('marks <html> with the surface it runs on: the web in a browser', async () => {
    document.documentElement.removeAttribute('data-surface');
    await boot();
    expect(document.documentElement.dataset.surface).toBe('web');
    expect(document.documentElement.classList.contains(IN_APP_CLASS)).toBe(false);
  });

  it('takes the surface the entry knows (spa-config), and off the web sets html.in-app-shell', async () => {
    await boot('es', { surface: 'desktop' });
    expect(document.documentElement.dataset.surface).toBe('desktop');
    expect(document.documentElement.classList.contains(IN_APP_CLASS)).toBe(true);
  });

  it('boots the theme with the contrast it is given; the default is the theme\'s own', async () => {
    await boot();
    expect(calls.find(([name]) => name === 'bootTheme')?.[1]).toEqual({ contrast: undefined });
    calls.length = 0;
    await boot('es', { contrast: 'aa' });
    expect(calls.find(([name]) => name === 'bootTheme')?.[1]).toEqual({ contrast: 'aa' });
  });

  it('provides the user menu of the project app-wide (none: only the theme)', async () => {
    const logout = vi.fn();
    const { app } = await boot('es', { userMenu: { logout } });
    const provided = (app._context.provides as Record<symbol, unknown>)[USER_MENU_KEY as symbol] as { logout?: unknown };
    expect(provided.logout).toBe(logout);
    const bare = await boot();
    expect((bare.app._context.provides as Record<symbol, unknown>)[USER_MENU_KEY as symbol]).toEqual({});
  });
});

// The shell's Home (HomePage at `/`, «Home» first in the menu) is the hub's: the SaaS has its own
// landing and a menu of its own, so it stays off unless the project asks for it.
describe('createShell: home', () => {
  it('home: true serves the shell Home at / and tells the menu to paint «Home» first', async () => {
    const { app, router } = await boot('es', { home: true });
    expect(router.resolve('/').name).toBe('home');
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items', home: true });
  });

  it('off by default: / is not the shell Home and the menu has no «Home»', async () => {
    const { app, router } = await boot();
    expect(router.hasRoute('home')).toBe(false);
    expect((provides(app)[SHELL_CONFIG_KEY as symbol] as { home?: boolean }).home).toBeFalsy();
  });
});

// The hub hands its own side menu (`sidebar`: the platform's entries, the QR in the footer, the rail);
// the SaaS keeps the menu of its session.
describe('createShell: sidebar', () => {
  const SIDEBAR = { groups: [[{ id: 'employees', labelKey: 'sidebar.employees', icon: 'ion:people-outline', to: '/employees' }]] };

  it('is provided app-wide, next to the rest of the config', async () => {
    const { app } = await boot('es', { home: true, sidebar: SIDEBAR });
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items', home: true, sidebar: SIDEBAR });
  });

  it('unset by default: the menu of the session, as the SaaS has it', async () => {
    const { app } = await boot();
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items' });
  });
});

// The project's own pieces of the chrome, mounted by the shell; none by default.
describe('createShell: chrome', () => {
  const Piece = { name: 'ProjectPiece', render: () => h('span') };

  it('is provided app-wide, next to the rest of the config', async () => {
    const chrome = { topbar: Piece, sidebarFooter: Piece };
    const { app } = await boot('es', { home: true, chrome });
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items', home: true, chrome });
  });

  it('unset by default: no piece of the project anywhere', async () => {
    const { app } = await boot();
    expect((provides(app)[SHELL_CONFIG_KEY as symbol] as { chrome?: unknown }).chrome).toBeUndefined();
  });
});

// What the 404 offers besides Home.
describe('createShell: support', () => {
  it('is provided app-wide, next to the rest of the config', async () => {
    const { app } = await boot('es', { supportHref: 'mailto:help@erplora.test' });
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({
      homePath: '/demo/items',
      supportHref: 'mailto:help@erplora.test',
    });
  });
});

describe('createShell: action notices', () => {
  it('provides the optional source factory without connecting it before the layer mounts', async () => {
    const actionNotices = vi.fn(() => ({ notices: ref([]), failed: ref(false) }));
    const { app } = await boot('es', { actionNotices });
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items', actionNotices });
    expect(actionNotices).not.toHaveBeenCalled();
  });

  it('leaves the config unchanged without action notices', async () => {
    const { app } = await boot();
    expect(provides(app)[SHELL_CONFIG_KEY as symbol]).toEqual({ homePath: '/demo/items' });
  });
});

// An app's piece that runs on every screen (the printing app's print host): a route of its `routes.ts` marked
// `background`, which is no screen. The shell keeps it out of the router and mounts its piece beside the pane.
describe("createShell: the apps' background pieces", () => {
  const Piece = { name: 'AppBackground', render: () => h('span') };

  it('a route marked background is no screen: the router does not know it, and its piece goes to the config', async () => {
    const { app, router } = await boot('es', {
      routes: [
        { path: '/demo/items', component: { template: '<div />' }, meta: { auth: true } },
        // What `() => import('./Piece.vue')` resolves to: a module, whose `default` Vue unwraps.
        { path: '/demo/host', component: () => Promise.resolve({ __esModule: true, default: Piece }), meta: { auth: true, background: true } },
      ],
    });
    expect(router.resolve('/demo/host').name).toBe('not-found');
    expect(router.resolve('/demo/items').meta.auth).toBe(true);
    const { backgrounds } = provides(app)[SHELL_CONFIG_KEY as symbol] as { backgrounds?: unknown[] };
    expect(backgrounds).toHaveLength(1);
    const loaded = await (backgrounds![0] as { __asyncLoader: () => Promise<unknown> }).__asyncLoader();
    expect(loaded).toEqual(Piece);
  });

  it('none by default: the config has no background pieces (the SaaS does not change)', async () => {
    const { app } = await boot();
    expect((provides(app)[SHELL_CONFIG_KEY as symbol] as { backgrounds?: unknown }).backgrounds).toBeUndefined();
  });
});

// An app's piece of the topbar (the chat's button): a route of its `routes.ts` marked `topbar`, which is no screen. The
// shell keeps it out of the router and hands its piece to the bar, in the order of the routes.
describe("createShell: the apps' topbar pieces", () => {
  const First = { name: 'FirstTopbarPiece', render: () => h('span') };
  const Second = { name: 'SecondTopbarPiece', render: () => h('span') };

  it('a route marked topbar is no screen: the router does not know it, and its piece goes to the config', async () => {
    const { app, router } = await boot('es', {
      routes: [
        { path: '/demo/items', component: { template: '<div />' }, meta: { auth: true } },
        { path: '/demo/button', component: () => Promise.resolve({ __esModule: true, default: First }), meta: { auth: true, topbar: true } },
        { path: '/demo/other', component: Second, meta: { auth: true, topbar: true } },
      ],
    });
    expect(router.resolve('/demo/button').name).toBe('not-found');
    expect(router.resolve('/demo/other').name).toBe('not-found');
    expect(router.resolve('/demo/items').meta.auth).toBe(true);
    const { topbars, backgrounds } = provides(app)[SHELL_CONFIG_KEY as symbol] as { topbars?: unknown[]; backgrounds?: unknown };
    expect(backgrounds).toBeUndefined();
    expect(topbars).toHaveLength(2);
    const loaded = await (topbars![0] as { __asyncLoader: () => Promise<unknown> }).__asyncLoader();
    expect(loaded).toEqual(First);
    expect(topbars![1]).toBe(Second);
  });

  it('none by default: the config has no topbar pieces (the SaaS does not change)', async () => {
    const { app } = await boot();
    expect((provides(app)[SHELL_CONFIG_KEY as symbol] as { topbars?: unknown }).topbars).toBeUndefined();
  });
});

describe('createShell.ts import order', () => {
  it('loads the theme in cascade order, every sheet our own or Ionic', () => {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'createShell.ts'), 'utf8');
    const sheets = [...source.matchAll(/^import '([^']+\.css)';$/gm)].map((m) => m[1]);
    expect(sheets.length).toBeGreaterThan(10);
    expect(sheets.filter((sheet) => !sheet.startsWith('./theme/') && !sheet.startsWith('@ionic/vue/css/'))).toEqual([]);
    const order = ['print', 'variables', 'palettes', 'glass', 'brand', 'erplora-logo', 'tabbar', 'polish', 'order-ticket', 'order-board', 'stat-card', 'charts', 'global'].map((sheet) =>
      source.indexOf(`import './theme/${sheet}.css';`),
    );
    expect(order.every((at) => at > -1), String(order)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
