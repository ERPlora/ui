// Leaving a screen that holds changes the person has not saved asks «Discard changes?» first, through the screen's bar:
// its Back (which Android's Back presses on a screen) asks before it moves, and any other way out of the screen's route
// (the side menu, a link) asks before the route changes. «Keep editing» stays with what was changed; «Discard changes»
// leaves, and the navigation Back starts is not asked again. With nothing unsaved, the screen is left at once.
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, nextTick, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router, RouterView } from 'vue-router';

import AppTopbar from './AppTopbar.vue';
import { createShellI18n } from './i18n';
import { HUB_CONFIG, HUB_ME } from './__tests__/hub-topbar';
import { createShellSession, SESSION_KEY } from './session';
import { SHELL_CONFIG_KEY } from './shell-config';
import { useUnsavedScreen } from './unsaved-screen';

vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('../components/FormModal/__tests__/ionModalStub');
  return { ...(await importOriginal<typeof import('@ionic/vue')>()), IonModal: IonModalStub };
});

const dirty = ref(false);

const SettingsScreen = defineComponent({
  setup() {
    useUnsavedScreen(dirty);
    return () => h('div', { class: 'ion-page' }, [h(AppTopbar, { title: 'Reservations' }), h('form')]);
  },
});
const Plain: Component = { render: () => h('div', { class: 'ion-page' }) };

let router: Router;
const mounted: VueWrapper[] = [];

/** Ionic's router as the shell provides it app-wide, recording what Back asked of it. */
const ionicRouter = () => ({ canGoBack: vi.fn(() => false), goBack: vi.fn(), handleNavigate: vi.fn(), handleNavigateBack: vi.fn() });

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Plain },
      { path: '/reservation', component: Plain },
      { path: '/reservation/settings', component: SettingsScreen },
      { path: '/elsewhere', component: Plain },
    ],
  });
  await router.push('/reservation/settings');
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  dirty.value = false;
  document.body.innerHTML = '';
});

async function mountApp(locale = 'en') {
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

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await flushPromises();
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const question = () => document.querySelector('.ep-confirm-dialog');
const questionText = (part: string) => document.querySelector(`.ep-confirm-dialog ${part}`)?.textContent?.trim();

async function pressBack(): Promise<void> {
  document.querySelector<HTMLElement>('ion-back-button[data-testid="topbar-back"]')!.click();
  await settle();
}

async function answer(choice: 'keep' | 'discard'): Promise<void> {
  const button = choice === 'keep' ? '.ep-form-modal__cancel' : '.ep-form-modal__submit';
  document.querySelector<HTMLElement>(`.ep-confirm-dialog ${button}`)!.click();
  await settle();
}

describe('leaving a screen with unsaved changes', () => {
  it('Back asks «Discard changes?» first, and «Keep editing» stays on the screen with what was changed', async () => {
    const { nav } = await mountApp();
    dirty.value = true;
    await pressBack();
    expect(questionText('.ep-form-modal__title')).toBe('Discard changes?');
    expect(question()?.textContent).toContain('What you changed on this screen has not been saved.');
    expect([questionText('.ep-form-modal__cancel'), questionText('.ep-form-modal__submit')]).toEqual(['Keep editing', 'Discard changes']);
    await answer('keep');
    expect(nav.handleNavigate).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/reservation/settings');
  });

  it('«Discard changes» on Back leaves, and the navigation Back starts is not asked again', async () => {
    const { nav } = await mountApp();
    dirty.value = true;
    await pressBack();
    await answer('discard');
    expect(nav.handleNavigate).toHaveBeenCalledExactlyOnceWith('/reservation', 'pop', 'back');
    const going = router.push('/reservation');
    await settle();
    expect(questionText('.ep-form-modal__title')).toBeUndefined();
    await going;
    expect(router.currentRoute.value.path).toBe('/reservation');
  });

  it('any other way out of the screen (the side menu, a link) asks too, and goes only on «Discard changes»', async () => {
    await mountApp();
    dirty.value = true;
    const kept = router.push('/elsewhere');
    await settle();
    expect(questionText('.ep-form-modal__title')).toBe('Discard changes?');
    await answer('keep');
    await kept;
    expect(router.currentRoute.value.path).toBe('/reservation/settings');

    const left = router.push('/elsewhere');
    await settle();
    await answer('discard');
    await left;
    expect(router.currentRoute.value.path).toBe('/elsewhere');
  });

  it('with nothing unsaved, Back and every other way out leave at once', async () => {
    const { nav } = await mountApp();
    await pressBack();
    expect(question()).toBeNull();
    expect(nav.handleNavigate).toHaveBeenCalledExactlyOnceWith('/reservation', 'pop', 'back');
    await router.push('/elsewhere');
    await settle();
    expect(question()).toBeNull();
    expect(router.currentRoute.value.path).toBe('/elsewhere');
  });

  it('asks in the person’s language', async () => {
    await mountApp('es');
    dirty.value = true;
    await pressBack();
    expect(questionText('.ep-form-modal__title')).toBe('¿Descartar los cambios?');
    expect(question()?.textContent).toContain('Lo que has cambiado en esta pantalla no se ha guardado.');
    expect([questionText('.ep-form-modal__cancel'), questionText('.ep-form-modal__submit')]).toEqual(['Seguir editando', 'Descartar cambios']);
  });
});
