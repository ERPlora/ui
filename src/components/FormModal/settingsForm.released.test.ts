// Ionic's router outlet keeps a settings page mounted under the screen opened over it (from «My apps», a link) and
// shows that same page when its address is opened again. Leaving it with something to send asked «Discard changes?»,
// so once the page is out of sight its form is as saved again, whether the form is the page's own or a part inside it.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue';

import { SAVED, SERVICE, type ServiceForm, type ServiceIn, type ServiceOut } from './__tests__/use-settings-form';
import { type SettingsForm, type SettingsFormOptions, useSettingsForm } from './settingsForm';
import type { FormModalError } from './types';

type Hooks = Record<string, (() => void)[] | undefined>;

const REFUSED: FormModalError = {
  code: 'invalid_payload',
  message: 'Check the highlighted details.',
  status: 422,
  fields: { default_duration: 'Ensure this value is at most 480.' },
};

let unmount: (() => void) | undefined;
afterEach(() => unmount?.());

/** A settings page as Ionic's outlet renders it, its form built in the page itself or in a part inside it. */
function mountPage(inside: boolean, options: SettingsFormOptions<ServiceOut, ServiceForm> = SERVICE) {
  const pending = ref(false);
  const error = shallowRef<FormModalError | null>(null);
  let settle: { answer: () => void; refuse: () => void } | undefined;
  const run = (input: ServiceIn) =>
    new Promise<ServiceOut>((answer, refuse) => {
      settle = { answer: () => answer({ ...SAVED, ...input }), refuse };
    });
  let settings: SettingsForm<ServiceForm, ServiceIn> | undefined;
  const Form = defineComponent(() => {
    settings = useSettingsForm(shallowRef(SAVED), { run, pending, error }, options);
    return () => h('form');
  });
  const page = ref<Hooks | null>(null);
  const Page = defineComponent(() => {
    if (!inside) settings = useSettingsForm(shallowRef(SAVED), { run, pending, error }, options);
    return () => h('div', { class: 'ion-page' }, inside ? [h('section', [h(Form)])] : []);
  });
  // Named as Ionic names its outlet: what a part inside a page looks for to hear its page.
  const Outlet = defineComponent(function IonRouterOutlet() {
    return () => h(Page, { ref: page });
  });
  const wrapper = mount(Outlet);
  unmount = () => wrapper.unmount();
  const fire = (hook: string) => {
    for (const hear of page.value?.[hook] ?? []) hear();
  };
  return {
    pending,
    error,
    settings: () => settings as SettingsForm<ServiceForm, ServiceIn>,
    settle: () => settle as NonNullable<typeof settle>,
    leave: () => fire('onIonViewDidLeave'),
    enter: () => fire('onIonViewWillEnter'),
  };
}

const AS_SAVED = SERVICE.toForm(SAVED);

describe.each([
  ['the page itself', false],
  ['a part inside the page', true],
])('a settings form in %s, left with its changes discarded', (_where, inside) => {
  it('is as saved once the page is out of sight, with nothing to send', () => {
    const s = mountPage(inside);
    s.settings().set('default_duration', '45');
    s.settings().set('show_prices', false);
    expect(s.settings().dirty.value).toBe(true);

    s.leave();
    s.enter();

    expect(s.settings().form.value).toEqual(AS_SAVED);
    expect([s.settings().dirty.value, s.settings().changes.value, [...s.settings().touched.value]]).toEqual([false, {}, []]);
  });

  it('says nothing more of what the server refused before', async () => {
    const s = mountPage(inside);
    s.settings().set('default_duration', '900');
    s.error.value = REFUSED;
    await nextTick();
    expect([s.settings().showsError.value, s.settings().fieldErrors.value]).toEqual([true, REFUSED.fields]);

    s.leave();

    expect([s.settings().showsError.value, s.settings().fieldErrors.value]).toEqual([false, {}]);
  });

  it('says nothing more of what the screen judged wrong before', async () => {
    const s = mountPage(inside, { ...SERVICE, judge: (form) => (form.default_duration === '0' ? { default_duration: 'More than 0 minutes.' } : null) });
    s.settings().set('default_duration', '0');
    await s.settings().save();
    expect(s.settings().fieldErrors.value).toEqual({ default_duration: 'More than 0 minutes.' });

    s.leave();

    expect(s.settings().fieldErrors.value).toEqual({});
  });

  it('a save on its way is not undone: what it answers is on screen when the page is back', async () => {
    const s = mountPage(inside);
    s.settings().set('default_duration', '45');
    const saving = s.settings().save();
    s.pending.value = true;
    s.leave();
    s.pending.value = false;
    s.error.value = REFUSED;
    s.settle().refuse();
    await saving;
    s.enter();

    expect([s.settings().form.value?.default_duration, s.settings().dirty.value, s.settings().showsError.value]).toEqual(['45', true, true]);
  });
});
