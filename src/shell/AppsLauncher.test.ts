import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => vi.fn());
vi.mock('./toast', () => ({ toast }));

import { IonModalStub, ionModalStubOf } from '../components/FormModal/__tests__/ionModalStub';
import { componentCss, declaration, vars } from '../components/__tests__/themeContrast';
import { unnamedButtons, unnamedIcons } from '../testing/a11y';
import { syllablesOf } from '../components/DataTable/nameSyllables';
import AppsLauncher from './AppsLauncher.vue';
import HubIcon from './HubIcon.vue';
import { createShellI18n } from './i18n';
import { createShellSession, SESSION_KEY, type SessionMe, type SessionStatus } from './session';
import { SHELL_CONFIG_KEY, type ShellConfig } from './shell-config';
import { appNameOf, installViewLoadRecovery } from './view-load';

function me(overrides: Partial<SessionMe> = {}): SessionMe {
  return {
    user: { id: 'u1', label: 'Ana Pérez' },
    permissions: ['demo.view', 'sale.view', 'kitchen.view'],
    menu: [
      { id: 'demo', label: 'Demo', items: [{ path: '/demo/items', label: 'Items', icon: 'ion:flask-outline' }] },
      { id: 'sale', label: 'Sales and point of sale', items: [{ path: '/sale/tickets', label: 'Tickets', icon: 'mdi:cart' }] },
      { id: 'kitchen', label: 'Kitchen', items: [{ path: '/kitchen', label: 'Kitchen', icon: 'ion:time-outline' }] },
    ],
    apps: [
      { label: 'demo', state: 'on' },
      { label: 'sale', state: 'on' },
      { label: 'kitchen', state: 'activating' },
    ],
    language: 'en',
    ...overrides,
  };
}

let router: Router;
/** The lazy page of `/sale/tickets`: a chunk that may fail to load. */
let ticketsChunk: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  ticketsChunk = vi.fn(async () => ({ template: '<div />' }));
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/demo/items', component: { template: '<div />' } },
      { path: '/sale/tickets', component: () => ticketsChunk() },
      { path: '/kitchen', component: { template: '<div />' } },
    ],
  });
  await router.push('/demo/items');
});

afterEach(() => {
  toast.mockReset();
  vi.restoreAllMocks();
});

function mountLauncher(
  data: SessionMe | null = me(),
  status: SessionStatus = 'live',
  locale = 'en',
  config: ShellConfig = { homePath: '/' },
  props: Record<string, unknown> = {},
  attachTo?: HTMLElement,
) {
  const session = ref<SessionMe | undefined>(data ?? undefined);
  const wrapper = mount(AppsLauncher, {
    props,
    attachTo,
    global: {
      plugins: [router, createShellI18n({ locale })],
      provide: { [SESSION_KEY as symbol]: createShellSession(session, ref(status)), [SHELL_CONFIG_KEY as symbol]: config },
      stubs: { IonModal: IonModalStub },
    },
  });
  return { wrapper, session };
}

type Wrapper = ReturnType<typeof mountLauncher>['wrapper'];
const trigger = (wrapper: Wrapper) => wrapper.get('[data-testid="topbar-apps"]');
const sheet = (wrapper: Wrapper) => wrapper.get('[data-stub="ion-modal"]');
const tiles = (wrapper: Wrapper) => wrapper.findAll('[data-testid="apps-launcher-app"]');

async function open(wrapper: Wrapper) {
  await trigger(wrapper).trigger('click');
  await flushPromises();
}

describe('AppsLauncher (the topbar door to the apps: «My apps» sheet, nav launcher)', () => {
  it('is a named button with the apps grid icon, that says it opens a dialog', () => {
    const { wrapper } = mountLauncher();
    const button = trigger(wrapper);
    expect(button.attributes('aria-label')).toBe('My apps');
    expect(button.attributes('aria-haspopup')).toBe('dialog');
    expect(button.attributes('aria-expanded')).toBe('false');
    expect(button.getComponent(HubIcon).props('name')).toBe('ion:apps-outline');
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    expect(unnamedIcons(wrapper.element)).toEqual([]);
    expect(mountLauncher(me(), 'live', 'es').wrapper.get('[data-testid="topbar-apps"]').attributes('aria-label')).toBe('Mis apps');
    wrapper.unmount();
  });

  it('opens a sheet titled «My apps» with one tile per app, its icon and its name', async () => {
    const { wrapper } = mountLauncher();
    expect(tiles(wrapper)).toHaveLength(0);
    await open(wrapper);
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('true');
    expect(sheet(wrapper).get('ion-title').text()).toBe('My apps');
    expect(tiles(wrapper).map((tile) => tile.get('.apps-launcher-name').text())).toEqual([
      'Demo',
      'Sales and point of sale',
      'Kitchen',
    ]);
    expect(tiles(wrapper).map((tile) => tile.getComponent(HubIcon).props('name'))).toEqual([
      'ion:flask-outline',
      'mdi:cart',
      'ion:time-outline',
    ]);
    wrapper.unmount();
  });

  it('is a sheet that sizes to its tiles and can be swiped away', async () => {
    const { wrapper } = mountLauncher();
    await open(wrapper);
    expect(sheet(wrapper).classes()).toContain('apps-launcher-sheet');
    expect(wrapper.findComponent(IonModalStub).attributes('data-testid')).toBe('apps-launcher');
    wrapper.unmount();
  });

  // A long name is cut on the tile; the full one is still there to read.
  it('every tile carries the full name of its app, to the eye (title) and to the ear', async () => {
    const { wrapper } = mountLauncher();
    await open(wrapper);
    const sale = tiles(wrapper)[1];
    expect(sale.attributes('title')).toBe('Sales and point of sale');
    expect(sale.attributes('aria-label')).toBe('Sales and point of sale');
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    wrapper.unmount();
  });

  // happy-dom lays nothing out: the Hub's e2e measures the tile in a browser.
  it('a long word of a name carries its syllables, so one wider than its tile goes on under a hyphen; the rest stay as they are', async () => {
    const named = (label: string, title: string) => ({ ...me().menu[0], id: label, label: title });
    const apps = me().apps.slice(0, 2);
    const menu = [named(apps[0].label, 'Automatizaciones'), named(apps[1].label, 'Bandeja de WhatsApp')];
    const { wrapper } = mountLauncher(me({ apps, menu }), 'live', 'es');
    await open(wrapper);
    await syllablesOf('es');
    await flushPromises();
    const names = tiles(wrapper).map((tile) => tile.get('.apps-launcher-name').element.textContent?.replaceAll('\u00AD', '·'));
    expect(names).toEqual(['Au·to·ma·ti·za·cio·nes', 'Bandeja de WhatsApp']);
    expect([tiles(wrapper)[0].attributes('title'), tiles(wrapper)[0].attributes('aria-label')]).toEqual(['Automatizaciones', 'Automatizaciones']);
    wrapper.unmount();
  });

  // Until the syllables arrive, or if they never do, a word wider than its tile is cut, not split at any letter.
  it('a name never breaks inside a word without its hyphen, and what does not fit ends in «…»', () => {
    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'AppsLauncher.vue'));
    expect(declaration(css, '.apps-launcher-name', 'overflow-wrap')).toBe('normal');
    expect(declaration(css, '.apps-launcher-name', 'text-overflow')).toBe('ellipsis');
  });

  // In Chrome on a tablet `vh` also counts the address bar and grows with the interface size: a sheet capped by it
  // came out taller than the page, its ✕ cut off. The sheet is capped by the page it covers, Ionic's wrapper (the
  // `content` part) is a column and its page shrinks into it, so the tiles scroll under the title.
  it('the sheet is as tall as its tiles up to a share of the page, never of the screen, and the tiles scroll inside', () => {
    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'AppsLauncher.vue'));
    expect(vars(css, '.apps-launcher-sheet')).toEqual({ '--height': 'auto', '--max-height': '80%' });
    expect(declaration(css, '.apps-launcher-sheet::part(content)', 'display')).toBe('flex');
    expect(declaration(css, '.apps-launcher-sheet::part(content)', 'flex-direction')).toBe('column');
    expect(declaration(css, '.apps-launcher-sheet :deep(.ion-page)', 'display')).toBe('flex');
    expect(declaration(css, '.apps-launcher-sheet :deep(.ion-page)', 'min-height')).toBe('0');
    expect(declaration(css, '.apps-launcher-body', 'overflow')).toBe('auto');
    expect(declaration(css, '.apps-launcher-body', 'max-height')).toBeUndefined();
  });

  it('a tile opens its app and closes the sheet', async () => {
    const { wrapper } = mountLauncher();
    await open(wrapper);
    await tiles(wrapper)[1].trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/sale/tickets');
    expect(tiles(wrapper)).toHaveLength(0);
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false');
    wrapper.unmount();
  });

  it('an app that is not on yet says so and opens nothing', async () => {
    const { wrapper } = mountLauncher();
    await open(wrapper);
    const kitchen = tiles(wrapper)[2];
    expect(kitchen.attributes('disabled')).toBeDefined();
    expect(kitchen.get('.apps-launcher-state').text()).toBe('Activating…');
    expect(kitchen.attributes('aria-label')).toBe('Kitchen, Activating…');
    await kitchen.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/demo/items');
    wrapper.unmount();
  });

  it('a screen reader hears it open and closed: its state reaches the button Ionic draws inside', async () => {
    const { wrapper } = mountLauncher(me(), 'live', 'en', { homePath: '/' }, {}, document.body);
    const native = () => trigger(wrapper).element.shadowRoot?.querySelector('button');
    await vi.waitFor(() => expect(native()?.getAttribute('aria-expanded')).toBe('false'));

    await open(wrapper);
    await vi.waitFor(() => expect(native()?.getAttribute('aria-expanded')).toBe('true'));
    ionModalStubOf(sheet(wrapper).element).dismiss('backdrop');
    await vi.waitFor(() => expect(native()?.getAttribute('aria-expanded')).toBe('false'));
    wrapper.unmount();
  });

  it('the close button and Ionic dismissing it (swipe, backdrop) close the sheet', async () => {
    const { wrapper } = mountLauncher();
    await open(wrapper);
    await wrapper.get('[data-testid="apps-launcher-close"]').trigger('click');
    await flushPromises();
    expect(tiles(wrapper)).toHaveLength(0);

    await open(wrapper);
    ionModalStubOf(sheet(wrapper).element).dismiss('backdrop');
    await flushPromises();
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false');
    wrapper.unmount();
  });

  // On a phone «My apps» is a row of the bar's «⋮»: the bar keeps the sheet and opens it from there.
  it('without its own button, its sheet opens and closes through `open` (v-model)', async () => {
    const closed = vi.fn();
    const { wrapper } = mountLauncher(me(), 'live', 'en', { homePath: '/' }, { showButton: false, 'onUpdate:open': closed });
    expect(wrapper.find('[data-testid="topbar-apps"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="apps-launcher"]').exists()).toBe(true);
    await wrapper.setProps({ open: true });
    await flushPromises();
    expect(tiles(wrapper)).toHaveLength(3);
    await wrapper.get('[data-testid="apps-launcher-close"]').trigger('click');
    expect(closed).toHaveBeenLastCalledWith(false);
    wrapper.unmount();
  });

  it('without apps, an empty state instead of an empty grid', async () => {
    const { wrapper } = mountLauncher(me({ apps: [] }));
    await open(wrapper);
    expect(tiles(wrapper)).toHaveLength(0);
    expect(sheet(wrapper).get('[data-testid="apps-launcher-empty"]').text()).toContain('No apps yet');
    wrapper.unmount();
  });

  it('while the session is on its way, says it is loading; if it never comes, says so', async () => {
    let { wrapper } = mountLauncher(null, 'loading');
    await open(wrapper);
    expect(sheet(wrapper).find('[data-testid="apps-launcher-loading"]').exists()).toBe(true);
    wrapper.unmount();

    ({ wrapper } = mountLauncher(null, 'error'));
    await open(wrapper);
    expect(sheet(wrapper).get('[data-testid="apps-launcher-error"]').text()).toContain('Could not load your apps');
    wrapper.unmount();
  });

  it('follows the live session: an app turned on appears without reloading', async () => {
    const { wrapper, session } = mountLauncher(me({ apps: [{ label: 'demo', state: 'on' }] }));
    await open(wrapper);
    expect(tiles(wrapper)).toHaveLength(1);
    session.value = me();
    await flushPromises();
    expect(tiles(wrapper)).toHaveLength(3);
    wrapper.unmount();
  });
});

// An app's page is a lazy chunk. One that did not arrive is handled by the shell router (`view-load.ts`,
// installed by `createShellRouter`) for every way of opening a screen, so the launcher adds nothing of its
// own to it; what it still says is a page that fails for any other reason.
describe('AppsLauncher: an app whose page fails to load', () => {
  const lostChunk = () => new TypeError('Failed to fetch dynamically imported module');
  let reopen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reopen = vi.fn();
    // The server answers for the file (a 404 after a deploy) unless a test cuts the network.
    vi.stubGlobal('fetch', vi.fn(async () => ({ status: 404 }) as Response));
    installViewLoadRecovery(router, reopen, (path) => appNameOf(me(), path));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('a flaky network the browser still calls online: the screen stays and one notice says which app', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    ticketsChunk.mockRejectedValue(lostChunk());
    const { wrapper } = mountLauncher();
    await open(wrapper);
    await tiles(wrapper)[1].trigger('click');
    await flushPromises();
    expect(reopen).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/demo/items');
    expect(toast).toHaveBeenCalledOnce();
    const { message, id, action } = toast.mock.calls[0][0];
    expect(message).toBe('Could not open Sales and point of sale. Check the connection and try again.');
    expect(id).toBe('view-load-failed');
    expect(action.label).toBe('Retry');
    wrapper.unmount();
  });

  it('tries once, no hidden retry: the router opens the app in a fresh document and the launcher says nothing over it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    ticketsChunk.mockRejectedValueOnce(lostChunk());
    const { wrapper } = mountLauncher();
    await open(wrapper);
    await tiles(wrapper)[1].trigger('click');
    await flushPromises();
    expect(ticketsChunk).toHaveBeenCalledOnce();
    expect(reopen).toHaveBeenCalledOnce();
    expect(reopen).toHaveBeenCalledWith('/sale/tickets');
    expect(toast).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("offline, one notice and not two: the router's, with its Retry", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    ticketsChunk.mockRejectedValue(lostChunk());
    const { wrapper } = mountLauncher();
    await open(wrapper);
    await tiles(wrapper)[1].trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/demo/items');
    expect(toast).toHaveBeenCalledOnce();
    expect(toast.mock.calls[0][0].id).toBe('view-load-failed');
    wrapper.unmount();
  });

  it('never stays silent: a page that fails for another reason says which app, with a Retry that loads it afresh', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    ticketsChunk.mockRejectedValue(new Error('TicketsPage: cannot read properties of undefined'));
    const { wrapper } = mountLauncher();
    await open(wrapper);
    await tiles(wrapper)[1].trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/demo/items');
    expect(error).toHaveBeenCalled();
    expect(reopen).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledOnce();
    const { message, tone, duration, id, action } = toast.mock.calls[0][0];
    expect(message).toBe('Could not open Sales and point of sale. Check the connection and try again.');
    expect(tone).toBe('error');
    expect(duration).toBe(0);
    expect(id).toBe('apps-launcher-open');
    expect(action.label).toBe('Retry');

    // The browser keeps a failed dynamic import failed for the life of the document (Chromium: no new
    // request, the same error), so a Retry inside the SPA would fail again: Retry loads the app's
    // page afresh, as Vite recommends for a chunk that did not load.
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    action.run();
    await flushPromises();
    expect(assign).toHaveBeenCalledWith('/sale/tickets');
    vi.unstubAllGlobals();
    wrapper.unmount();
  });
});

// A screen of an app has no Back, so the way out of an app is this sheet; with the shell's Home on (the
// hub) its first entry is «Home», before the apps and whatever state the list is in.
describe('AppsLauncher: «Home» first, the way out of an app (the hub)', () => {
  const HUB: ShellConfig = { homePath: '/', home: true };
  const home = (wrapper: Wrapper) => sheet(wrapper).find('[data-testid="apps-launcher-home"]');

  it('the first entry of the sheet is «Home», with the menu\'s icon, then the apps', async () => {
    const { wrapper } = mountLauncher(me(), 'live', 'en', HUB);
    await open(wrapper);
    const entries = sheet(wrapper).findAll('.apps-launcher-app');
    expect(entries[0].attributes('data-testid')).toBe('apps-launcher-home');
    expect(entries.slice(1).map((entry) => entry.attributes('data-testid'))).toEqual(Array(3).fill('apps-launcher-app'));
    expect(home(wrapper).get('.apps-launcher-name').text()).toBe('Home');
    expect(home(wrapper).attributes('aria-label')).toBe('Home');
    expect(home(wrapper).getComponent(HubIcon).props('name')).toBe('ion:home-outline');
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    wrapper.unmount();
  });

  it('says «Inicio» in Spanish', async () => {
    const { wrapper } = mountLauncher(me(), 'live', 'es', HUB);
    await open(wrapper);
    expect(home(wrapper).get('.apps-launcher-name').text()).toBe('Inicio');
    wrapper.unmount();
  });

  it('«Home» goes Home and closes the sheet', async () => {
    const { wrapper } = mountLauncher(me(), 'live', 'en', HUB);
    await open(wrapper);
    await home(wrapper).trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/');
    expect(tiles(wrapper)).toHaveLength(0);
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false');
    wrapper.unmount();
  });

  it('on Home itself it says so (the current page)', async () => {
    await router.push('/');
    const { wrapper } = mountLauncher(me(), 'live', 'en', HUB);
    await open(wrapper);
    expect(home(wrapper).attributes('aria-current')).toBe('page');
    wrapper.unmount();
  });

  it('«Home» is there with no apps, while they load and when they could not be read', async () => {
    for (const [data, status, state] of [
      [me({ apps: [] }), 'live', 'apps-launcher-empty'],
      [null, 'loading', 'apps-launcher-loading'],
      [null, 'error', 'apps-launcher-error'],
    ] as const) {
      const { wrapper } = mountLauncher(data, status, 'en', HUB);
      await open(wrapper);
      expect(home(wrapper).exists(), status).toBe(true);
      expect(sheet(wrapper).find(`[data-testid="${state}"]`).exists(), status).toBe(true);
      wrapper.unmount();
    }
  });

  it('without the shell\'s Home (the SaaS) there is no «Home» entry', async () => {
    const { wrapper } = mountLauncher();
    await open(wrapper);
    expect(home(wrapper).exists()).toBe(false);
    wrapper.unmount();
  });
});
