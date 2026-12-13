// A settings page holds its screen while it has something to save: leaving it asks «Discard changes?» first, with no
// line of its own (every page built on `useSettingsForm` gets it); once saved, or changed back, it leaves at once.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref, shallowRef } from 'vue';
import type { Router } from 'vue-router';

import { answerQuestion, mountLeavingApp, questionText, routerOn, screenWithBar, settle, unmountLeavingApps } from '../../shell/__tests__/leave-screen';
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
    return screenWithBar('Services');
  },
});
let router: Router;

beforeEach(async () => {
  router = await routerOn('/service/settings', SettingsPage, ['/']);
  await mountLeavingApp(router);
});

afterEach(unmountLeavingApps);

const title = () => questionText('.ep-form-modal__title');

describe('a settings page with something to save', () => {
  it('asks «Discard changes?» before it is left, and stays on «Keep editing»', async () => {
    settings.set('default_duration', '45');
    const going = router.push('/');
    await settle();
    expect(title()).toBe('Discard changes?');
    await answerQuestion('keep');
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
