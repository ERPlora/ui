// The topbar's Back with the shell's Home on (the hub): Ionic's back button, icon only, at the left end of the bar on
// every screen but Home, going to the screen the screen hangs from unless the person came down from another one.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { componentCss, declaration } from '../components/__tests__/themeContrast';
import { unnamedButtons, unnamedIcons } from '../testing/a11y';
import AppTopbar from './AppTopbar.vue';
import { createShellI18n } from './i18n';
import { HUB_CONFIG, HUB_ME } from './__tests__/hub-topbar';
import { createShellSession, SESSION_KEY } from './session';
import { SHELL_CONFIG_KEY, type ShellConfig } from './shell-config';

const SAAS: Partial<ShellConfig> = { homePath: '/dashboard' };

let router: Router;

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...['/', '/dashboard', '/demo/items', '/demo/items/:id', '/settings'].map((path) => ({
        path,
        component: { template: '<div />' },
        meta: { auth: true },
      })),
      { path: '/p/:slug/invoice/:code', component: { template: '<div />' }, meta: { auth: false, chrome: false } },
    ],
  });
  await router.push('/demo/items');
});

/** Ionic's router as the shell's provides it app-wide (`navManager`), recording what Back asked of it. */
function ionicRouter(canGoBack = false) {
  return {
    canGoBack: vi.fn(() => canGoBack),
    goBack: vi.fn(),
    handleNavigate: vi.fn(),
    handleNavigateBack: vi.fn(),
  };
}

function mountTopbar(props: Record<string, unknown> = {}, { config = HUB_CONFIG, locale = 'en', nav = ionicRouter() } = {}) {
  const wrapper = mount(AppTopbar, {
    props: { title: 'Items', ...props },
    // In the document, as in the app: Ionic's components only run their own DOM work once connected.
    attachTo: document.body,
    global: {
      plugins: [router, createShellI18n({ locale })],
      provide: {
        navManager: nav,
        [SHELL_CONFIG_KEY as symbol]: { homePath: '/', ...config },
        [SESSION_KEY as symbol]: createShellSession(ref(HUB_ME), ref('live')),
      },
    },
  });
  return { wrapper, nav };
}

const back = (wrapper: ReturnType<typeof mountTopbar>['wrapper']) => wrapper.find('ion-back-button[data-testid="topbar-back"]');

describe('AppTopbar Back, with the shell\'s Home (the hub)', () => {
  it('is on every screen but Home: the root of an app, a screen of the platform, a detail', async () => {
    for (const path of ['/demo/items', '/settings', '/demo/items/1']) {
      await router.push(path);
      expect(back(mountTopbar().wrapper).exists(), path).toBe(true);
    }
    await router.push('/');
    expect(back(mountTopbar({ title: 'Home' }).wrapper).exists()).toBe(false);
  });

  it("not on a screen with its own frame (a customer's public page): Home is not hers to go back to", async () => {
    await router.push('/p/a/invoice/K7');
    expect(back(mountTopbar({ title: 'Invoice' }).wrapper).exists()).toBe(false);
    expect(back(mountTopbar({ title: 'Invoice', backHref: '/demo/items' }).wrapper).exists()).toBe(true);
  });

  it('belongs to the screen its bar opened on: a page Ionic keeps under the next one keeps its own Back', async () => {
    await router.push('/');
    const home = mountTopbar({ title: 'Home' }).wrapper;
    await router.push('/demo/items');
    const items = mountTopbar().wrapper;
    await router.push('/');
    await flushPromises();
    expect(back(home).exists()).toBe(false);
    expect(back(items).exists()).toBe(true);
  });

  it("is Ionic's back button with its arrow alone: no «Back» text, named to the ear and on hover, in the user language", () => {
    const button = back(mountTopbar().wrapper);
    const host = button.element as HTMLElement & { text?: string; icon?: string };
    expect(host.text).toBe('');
    expect(host.icon).toBe('arrow-back-outline');
    expect([button.attributes('aria-label'), button.attributes('title')]).toEqual(['Back', 'Back']);
    const es = back(mountTopbar({}, { locale: 'es' }).wrapper);
    expect([es.attributes('aria-label'), es.attributes('title')]).toEqual(['Atrás', 'Atrás']);
  });

  // happy-dom lays nothing out: this reads the rule (the e2e of the hub measures the box).
  it("is as big a target as the bar's other icon buttons, not Ionic's iOS arrow alone (24 px wide)", () => {
    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'AppTopbar.vue'));
    const rule = (property: string) => declaration(css, '.app-topbar ion-back-button', property);
    expect([rule('--min-width'), rule('--min-height')]).toEqual(['38px', '40px']);
  });

  it('nothing in the bar goes unnamed', () => {
    const { wrapper } = mountTopbar();
    expect(unnamedIcons(wrapper.element)).toEqual([]);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
  });

  it('sits at the left end of the bar, the menu button beside it', () => {
    const start = mountTopbar().wrapper.get('ion-buttons[slot="start"]');
    const order = start
      .findAll('ion-back-button, ion-menu-button, [data-testid="topbar-rail"]')
      .map((el) => el.attributes('data-testid') ?? 'menu');
    expect(order).toEqual(['topbar-back', 'menu', 'topbar-rail']);
  });

  it('falls back on the screen it hangs from, read off the routes; a page may still name its own', async () => {
    expect(back(mountTopbar().wrapper).attributes('default-href')).toBe('/');
    await router.push('/demo/items/1');
    expect(back(mountTopbar().wrapper).attributes('default-href')).toBe('/demo/items');
    expect(back(mountTopbar({ backHref: '/settings' }).wrapper).attributes('default-href')).toBe('/settings');
  });

  it('on the root of an app goes Home through Ionic, and only once a click', async () => {
    const { wrapper, nav } = mountTopbar({}, { nav: ionicRouter(true) });
    await back(wrapper).trigger('click');
    await flushPromises();
    expect(nav.handleNavigate).toHaveBeenCalledExactlyOnceWith('/', 'pop', 'back');
    expect(nav.goBack).not.toHaveBeenCalled();
    expect(nav.handleNavigateBack).not.toHaveBeenCalled();
  });

  it('on a detail it came down to, back to where it came from', async () => {
    await router.push('/demo/items/1');
    const { wrapper, nav } = mountTopbar({}, { nav: ionicRouter(true) });
    await back(wrapper).trigger('click');
    await flushPromises();
    expect(nav.goBack).toHaveBeenCalledOnce();
    expect(nav.handleNavigate).not.toHaveBeenCalled();
  });

  it('asks the page first (`beforeBack`): it stays when the page says no, and goes when it says yes', async () => {
    const answer = vi.fn(async () => false);
    const { wrapper, nav } = mountTopbar({ beforeBack: answer });
    await back(wrapper).trigger('click');
    await flushPromises();
    expect(answer).toHaveBeenCalledOnce();
    expect(nav.handleNavigate).not.toHaveBeenCalled();
    answer.mockResolvedValue(true);
    await back(wrapper).trigger('click');
    await flushPromises();
    expect(nav.handleNavigate).toHaveBeenCalledExactlyOnceWith('/', 'pop', 'back');
  });

  it('leaves the screen in one go, past the entries a record opened and closed on it left in the history', async () => {
    const addresses = ['/demo/items', '/demo/items/1', '/demo/items/1?open=1', '/demo/items/1'];
    for (const address of addresses) await router.push(address);
    // The browser's own list of entries (the Navigation API), which happy-dom does not have.
    vi.stubGlobal('navigation', {
      entries: () => addresses.map((address) => ({ url: `https://hub.test${address}` })),
      currentEntry: { index: addresses.length - 1 },
    });
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const { wrapper, nav } = mountTopbar({}, { nav: ionicRouter(true) });
    await back(wrapper).trigger('click');
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/demo/items'));
    expect(nav.goBack).not.toHaveBeenCalled();
    expect(nav.handleNavigate).not.toHaveBeenCalled();
  });
});

describe('AppTopbar Back, without the shell\'s Home (the SaaS panel)', () => {
  it('only on a screen that names where it goes (`backHref`)', async () => {
    expect(back(mountTopbar({}, { config: SAAS }).wrapper).exists()).toBe(false);
    await router.push('/demo/items/1');
    expect(back(mountTopbar({}, { config: SAAS }).wrapper).exists()).toBe(false);
    const { wrapper } = mountTopbar({ backHref: '/demo/items' }, { config: SAAS });
    expect(back(wrapper).attributes('default-href')).toBe('/demo/items');
  });
});
