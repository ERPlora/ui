// Leaving a screen that holds changes the person has not saved asks «Discard changes?» first, through the screen's bar:
// its Back (which Android's Back presses on a screen) asks before it moves, and any other way out of the screen's route
// (the side menu, a link) asks before the route changes. «Keep editing» stays with what was changed; «Discard changes»
// leaves, and the navigation Back starts is not asked again. With nothing unsaved, the screen is left at once.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import AppTopbar from './AppTopbar.vue';
import { answerQuestion, mountLeavingApp, PLAIN_SCREEN, questionText, settle, unmountLeavingApps } from './__tests__/leave-screen';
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
let router: Router;

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: PLAIN_SCREEN },
      { path: '/reservation', component: PLAIN_SCREEN },
      { path: '/reservation/settings', component: SettingsScreen },
      { path: '/elsewhere', component: PLAIN_SCREEN },
    ],
  });
  await router.push('/reservation/settings');
});

afterEach(() => {
  unmountLeavingApps();
  dirty.value = false;
});

const question = () => document.querySelector('.ep-confirm-dialog');

async function pressBack(): Promise<void> {
  document.querySelector<HTMLElement>('ion-back-button[data-testid="topbar-back"]')!.click();
  await settle();
}

describe('leaving a screen with unsaved changes', () => {
  it('Back asks «Discard changes?» first, and «Keep editing» stays on the screen with what was changed', async () => {
    const { nav } = await mountLeavingApp(router);
    dirty.value = true;
    await pressBack();
    expect(questionText('.ep-form-modal__title')).toBe('Discard changes?');
    expect(question()?.textContent).toContain('What you changed on this screen has not been saved.');
    expect([questionText('.ep-form-modal__cancel'), questionText('.ep-form-modal__submit')]).toEqual(['Keep editing', 'Discard changes']);
    await answerQuestion('keep');
    expect(nav.handleNavigate).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/reservation/settings');
  });

  it('«Discard changes» on Back leaves, and the navigation Back starts is not asked again', async () => {
    const { nav } = await mountLeavingApp(router);
    dirty.value = true;
    await pressBack();
    await answerQuestion('discard');
    expect(nav.handleNavigate).toHaveBeenCalledExactlyOnceWith('/reservation', 'pop', 'back');
    const going = router.push('/reservation');
    await settle();
    expect(questionText('.ep-form-modal__title')).toBeUndefined();
    await going;
    expect(router.currentRoute.value.path).toBe('/reservation');
  });

  it('any other way out of the screen (the side menu, a link) asks too, and goes only on «Discard changes»', async () => {
    await mountLeavingApp(router);
    dirty.value = true;
    const kept = router.push('/elsewhere');
    await settle();
    expect(questionText('.ep-form-modal__title')).toBe('Discard changes?');
    await answerQuestion('keep');
    await kept;
    expect(router.currentRoute.value.path).toBe('/reservation/settings');

    const left = router.push('/elsewhere');
    await settle();
    await answerQuestion('discard');
    await left;
    expect(router.currentRoute.value.path).toBe('/elsewhere');
  });

  it('with nothing unsaved, Back and every other way out leave at once', async () => {
    const { nav } = await mountLeavingApp(router);
    await pressBack();
    expect(question()).toBeNull();
    expect(nav.handleNavigate).toHaveBeenCalledExactlyOnceWith('/reservation', 'pop', 'back');
    await router.push('/elsewhere');
    await settle();
    expect(question()).toBeNull();
    expect(router.currentRoute.value.path).toBe('/elsewhere');
  });

  it('asks in the person’s language', async () => {
    await mountLeavingApp(router, 'es');
    dirty.value = true;
    await pressBack();
    expect(questionText('.ep-form-modal__title')).toBe('¿Descartar los cambios?');
    expect(question()?.textContent).toContain('Lo que has cambiado en esta pantalla no se ha guardado.');
    expect([questionText('.ep-form-modal__cancel'), questionText('.ep-form-modal__submit')]).toEqual(['Seguir editando', 'Descartar cambios']);
  });
});
