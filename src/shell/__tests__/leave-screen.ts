// The app the tests of leaving a screen mount: the router's outlet with the shell's i18n, Ionic's router, the hub's
// config and its person, as the shell provides them; the screen being left, with its bar, and the plain screens to
// leave to; and the question on screen.
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { vi } from 'vitest';
import { type Component, h, nextTick, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router, RouterView } from 'vue-router';

import AppTopbar from '../AppTopbar.vue';
import { createShellI18n } from '../i18n';
import { createShellSession, SESSION_KEY } from '../session';
import { SHELL_CONFIG_KEY } from '../shell-config';
import { HUB_CONFIG, HUB_ME } from './hub-topbar';

/** A screen with nothing on it, to leave to. */
export const PLAIN_SCREEN: Component = { render: () => h('div', { class: 'ion-page' }) };

/** What the screen being left paints: its bar, titled `title`, and its form. */
export const screenWithBar = (title: string) => () => h('div', { class: 'ion-page' }, [h(AppTopbar, { title }), h('form')]);

/** A router on `path` (the screen being left, `screen`), with a plain screen at each of `others`. */
export async function routerOn(path: string, screen: Component, others: readonly string[]): Promise<Router> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path, component: screen }, ...others.map((other) => ({ path: other, component: PLAIN_SCREEN }))],
  });
  await router.push(path);
  return router;
}

/** Ionic's router as the shell provides it app-wide, recording what Back asked of it. */
export const ionicRouter = () => ({ canGoBack: vi.fn(() => false), goBack: vi.fn(), handleNavigate: vi.fn(), handleNavigateBack: vi.fn() });

const mounted: VueWrapper[] = [];

/** Waits for the router, Ionic's overlays and the question to settle. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await flushPromises();
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Mounts the app on `router`, in the document. */
export async function mountLeavingApp(router: Router, locale = 'en') {
  const nav = ionicRouter();
  const root: Component = { render: () => h(RouterView) };
  const wrapper = mount(root, {
    attachTo: document.body,
    global: {
      plugins: [router, createShellI18n({ locale })],
      provide: {
        navManager: nav,
        [SHELL_CONFIG_KEY as symbol]: HUB_CONFIG,
        [SESSION_KEY as symbol]: createShellSession(ref(HUB_ME), ref('live')),
      },
    },
  });
  mounted.push(wrapper);
  await settle();
  return { wrapper, nav };
}

/** Unmounts what `mountLeavingApp` mounted and empties the document: an `afterEach`. */
export function unmountLeavingApps(): void {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
}

/** A part of the question on screen, by its selector, or `undefined` while there is none. */
export const questionText = (part: string): string | undefined => document.querySelector(`.ep-confirm-dialog ${part}`)?.textContent?.trim();

/** Answers the question on screen: «Keep editing» or «Discard changes». */
export async function answerQuestion(choice: 'keep' | 'discard'): Promise<void> {
  const button = choice === 'keep' ? '.ep-form-modal__cancel' : '.ep-form-modal__submit';
  document.querySelector<HTMLElement>(`.ep-confirm-dialog ${button}`)!.click();
  await settle();
}
