// A settings page holds its screen while it has something to save: leaving it asks «Discard changes?» first, with no
// line of its own (every page built on `useSettingsForm` gets it); once saved, or changed back, it leaves at once.
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, nextTick, ref, shallowRef } from 'vue';
import { createMemoryHistory, createRouter, type Router, RouterView } from 'vue-router';

import AppTopbar from '../../shell/AppTopbar.vue';
import { createShellI18n } from '../../shell/i18n';
import { HUB_CONFIG, HUB_ME } from '../../shell/__tests__/hub-topbar';
import { createShellSession, SESSION_KEY } from '../../shell/session';
import { SHELL_CONFIG_KEY } from '../../shell/shell-config';
import { SAVED, SERVICE, type ServiceForm, type ServiceIn, type ServiceOut } from './__tests__/use-settings-form';
import { type SettingsForm, useSettingsForm } from './settingsForm';
import type { FormModalError } from './types';

vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('./__tests__/ionModalStub');
  return { ...(await importOriginal<typeof import('@ionic/vue')>()), IonModal: IonModalStub };
});

let settings: SettingsForm<ServiceForm, ServiceIn>;
const run = vi.fn(async (input: ServiceIn): Promise<ServiceOut> => ({ ...SAVED, ...input }));

const SettingsPage = defineComponent({
  setup() {
    const command = { run, pending: ref(false), error: shallowRef<FormModalError | null>(null) };
    settings = useSettingsForm(shallowRef(SAVED), command, SERVICE);
    return () => h('div', { class: 'ion-page' }, [h(AppTopbar, { title: 'Services' }), h('form')]);
  },
});
const Plain: Component = { render: () => h('div', { class: 'ion-page' }) };

let router: Router;
const mounted: VueWrapper[] = [];

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Plain },
      { path: '/service/settings', component: SettingsPage },
    ],
  });
  await router.push('/service/settings');
  const root: Component = { render: () => h(RouterView) };
  const wrapper = mount(root, {
    attachTo: document.body,
    global: {
      plugins: [router, createShellI18n({ locale: 'en' })],
      provide: {
        navManager: { canGoBack: () => false, goBack: vi.fn(), handleNavigate: vi.fn(), handleNavigateBack: vi.fn() },
        [SHELL_CONFIG_KEY as symbol]: HUB_CONFIG,
        [SESSION_KEY as symbol]: createShellSession(ref(HUB_ME), ref('live')),
      },
    },
  });
  mounted.push(wrapper);
  await settle();
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
});

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await flushPromises();
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const title = () => document.querySelector('.ep-confirm-dialog .ep-form-modal__title')?.textContent?.trim();

describe('a settings page with something to save', () => {
  it('asks «Discard changes?» before it is left, and stays on «Keep editing»', async () => {
    settings.set('default_duration', '45');
    const going = router.push('/');
    await settle();
    expect(title()).toBe('Discard changes?');
    document.querySelector<HTMLElement>('.ep-confirm-dialog .ep-form-modal__cancel')!.click();
    await settle();
    await going;
    expect(router.currentRoute.value.path).toBe('/service/settings');
    expect(settings.form.value?.default_duration).toBe('45');
  });

  it('once saved, it is left at once', async () => {
    settings.set('default_duration', '45');
    await settings.save();
    await router.push('/');
    await settle();
    expect(title()).toBeUndefined();
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('a field changed back to what is saved holds nothing', async () => {
    settings.set('default_duration', '45');
    settings.set('default_duration', String(SAVED.default_duration));
    await router.push('/');
    await settle();
    expect(title()).toBeUndefined();
    expect(router.currentRoute.value.path).toBe('/');
  });
});
