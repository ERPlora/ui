import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IonInput } from '@ionic/vue';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { defineComponent, h, ref, shallowRef, type PropType, type VNode } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { resolveIcon } from '../../shell/icons';
import * as components from '../index';
import SettingsFormFooter, { type SettingsFormFooterState } from './SettingsFormFooter.vue';
import { useSettingsForm } from './settingsForm';
import type { FormModalError } from './types';
import { markedField } from './__tests__/form-modal';
import { settingsFormOn, stopSettingsForms } from './__tests__/settings-form';

const HERE = dirname(fileURLToPath(import.meta.url));

type Props = InstanceType<typeof SettingsFormFooter>['$props'];

interface StateSeed {
  saved?: boolean;
  dirty?: boolean;
  pending?: boolean;
  showsError?: boolean;
  error?: FormModalError | null;
}

/** What useSettingsForm gives the footer, by hand. */
function state(seed: StateSeed = {}) {
  return {
    saved: ref(seed.saved ?? false),
    dirty: ref(seed.dirty ?? false),
    pending: ref(seed.pending ?? false),
    showsError: ref(seed.showsError ?? false),
    error: shallowRef<FormModalError | null>(seed.error ?? null),
    save: vi.fn(async (): Promise<void> => {}),
  };
}

const TEXTS = { saveLabel: 'Save', savedLabel: 'Settings saved' } as const;

const REFUSED: FormModalError = { code: 'conflict', message: 'Someone else changed them.', status: 409 };

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

/** A settings page's form: a field (`field`, else a line of text), then the footer at its end. */
const SettingsPage = defineComponent({
  props: { footer: { type: Object as PropType<Props>, required: true }, field: { type: Function as PropType<() => VNode>, default: undefined } },
  setup: (props) => () =>
    h('form', { 'data-testid': 'page-form' }, [
      props.field ? props.field() : h('p', { 'data-testid': 'page-field' }, 'A field'),
      h(SettingsFormFooter, props.footer),
    ]),
});

/** Mounts the footer where a page has it: at the end of its `<form>`. */
function mountFooter<S extends SettingsFormFooterState>(settings: S, props: Partial<Props> = {}, field?: () => VNode) {
  const footer = { settings, testid: 'demo-settings', ...TEXTS, ...props };
  const wrapper = mount(SettingsPage, { props: { footer, field }, global: { plugins: [createShellI18n({ locale: 'en' })] } });
  mounted.push(wrapper);
  const hook = (suffix: string, prefix = 'demo-settings') => wrapper.find(`[data-testid="${prefix}-${suffix}"]`);
  return { wrapper, settings, hook };
}

const disabled = (el: Element): boolean =>
  (el as HTMLElement & { disabled?: boolean }).disabled === true || el.hasAttribute('disabled');

const iconOf = (el: Element): string | undefined => (el as HTMLElement & { icon?: string }).icon;

/** A prop of an Ionic element: Vue sets it as the element's property (as `disabled`), not as an attribute. */
const propOf = (el: Element, name: string): unknown => (el as unknown as Record<string, unknown>)[name] ?? el.getAttribute(name);

describe('SettingsFormFooter', () => {
  it('is in @erplora/ui/components, next to useSettingsForm', () => {
    expect(components.SettingsFormFooter).toBe(SettingsFormFooter);
  });

  it('paints «Save» alone while nothing happened, off with nothing to send', () => {
    const { hook } = mountFooter(state());
    const save = hook('save');
    expect(save.exists()).toBe(true);
    expect(save.element.tagName).toBe('ION-BUTTON');
    expect(propOf(save.element, 'type')).toBe('submit');
    expect(save.text()).toBe('Save');
    expect(disabled(save.element)).toBe(true);
    expect(hook('save-error').exists()).toBe(false);
    expect(hook('saved').exists()).toBe(false);
  });

  it('turns «Save» on when there is something to send, and off again while it is on its way', async () => {
    const { hook, settings } = mountFooter(state({ dirty: true }));
    expect(disabled(hook('save').element)).toBe(false);
    settings.pending.value = true;
    await flushPromises();
    expect(disabled(hook('save').element)).toBe(true);
  });

  it('a tap on «Save» saves the form', async () => {
    const { hook, settings } = mountFooter(state({ dirty: true }));
    await hook('save').trigger('click');
    expect(settings.save).toHaveBeenCalledTimes(1);
  });

  it('a refusal says itself in a red notice, with its message under the page heading, while useSettingsForm says it has something to say', async () => {
    const { hook, settings } = mountFooter(state({ showsError: true, error: REFUSED }), { errorHeading: 'The settings were not saved' });
    const notice = hook('save-error');
    expect(notice.exists()).toBe(true);
    expect(notice.attributes('data-tone')).toBe('danger');
    expect(notice.get('.heading').text()).toBe('The settings were not saved');
    expect(notice.get('.body').text()).toBe('Someone else changed them.');
    // It follows useSettingsForm's `showsError`, not the bare error: a corrected field takes it away.
    settings.showsError.value = false;
    await flushPromises();
    expect(hook('save-error').exists()).toBe(false);
  });

  it('without a heading, the red notice is the message alone', () => {
    const { hook } = mountFooter(state({ showsError: true, error: REFUSED }));
    expect(hook('save-error').find('.heading').exists()).toBe(false);
    expect(hook('save-error').get('.body').text()).toBe('Someone else changed them.');
  });

  it('«saved» says the page text in a green notice while the last save stands', async () => {
    const { hook, settings } = mountFooter(state({ saved: true }));
    const notice = hook('saved');
    expect(notice.exists()).toBe(true);
    expect(notice.attributes('data-tone')).toBe('success');
    expect(notice.get('.body').text()).toBe('Settings saved');
    settings.saved.value = false;
    await flushPromises();
    expect(hook('saved').exists()).toBe(false);
  });

  it('every text is the page one: the piece says nothing of its own', () => {
    const { wrapper, hook } = mountFooter(state({ saved: true, showsError: true, error: REFUSED }), {
      saveLabel: 'Guardar',
      savedLabel: 'Ajustes guardados',
      errorHeading: 'No se pudieron guardar los ajustes',
    });
    expect(hook('save').text()).toBe('Guardar');
    expect(hook('saved').get('.body').text()).toBe('Ajustes guardados');
    expect(hook('save-error').get('.heading').text()).toBe('No se pudieron guardar los ajustes');
    expect(wrapper.text()).not.toMatch(/\bSave\b|saved/);
  });

  it('the notices are the page form\'s own children, right before the row that holds «Save»', () => {
    const { wrapper, hook } = mountFooter(state({ saved: true, showsError: true, error: REFUSED }));
    const form = wrapper.get('[data-testid="page-form"]').element;
    const ids = [...form.children].map((child) => child.getAttribute('data-testid'));
    expect(ids).toEqual(['page-field', 'demo-settings-save-error', 'demo-settings-saved', null]);
    const row = form.lastElementChild!;
    expect(row.classList.contains('ep-settings-form-footer__actions')).toBe(true);
    expect([...row.children]).toEqual([hook('save').element]);
  });

  // A «Save» stretched as a grid child is as wide as the form: a bar 1168 px long on a 1440x900 page.
  it('«Save» sits at the end of its row, at its own width, as FormModal\'s does', () => {
    const { hook } = mountFooter(state());
    const source = readFileSync(join(HERE, 'SettingsFormFooter.vue'), 'utf8');
    const style = /<style scoped>([\s\S]*?)<\/style>/.exec(source)?.[1] ?? '';
    const row = /\.ep-settings-form-footer__actions\s*\{([^}]*)\}/.exec(style)?.[1] ?? '';
    expect(row).toMatch(/display:\s*flex;/);
    expect(row).toMatch(/justify-content:\s*flex-end;/);
    expect(style).not.toMatch(/width:\s*100%|flex:\s*1|flex-grow/);
    expect(propOf(hook('save').element, 'expand')).toBeNull();
  });

  it('its hooks carry the page prefix (`<testid>-save-error`, `-saved`, `-save`)', () => {
    const { hook } = mountFooter(state({ saved: true, showsError: true, error: REFUSED }), { testid: 'ob-settings' });
    expect(hook('save-error', 'ob-settings').exists()).toBe(true);
    expect(hook('saved', 'ob-settings').exists()).toBe(true);
    expect(hook('save', 'ob-settings').exists()).toBe(true);
  });

  describe('variants', () => {
    it('`spinner`: «Save» spins while it is on its way, and only then (Staff, Attendance)', async () => {
      const { hook, settings } = mountFooter(state({ dirty: true }), { spinner: true });
      expect(hook('save').find('ion-spinner').exists()).toBe(false);
      settings.pending.value = true;
      await flushPromises();
      const spinner = hook('save').get('ion-spinner');
      expect(propOf(spinner.element, 'name')).toBe('crescent');
      expect(spinner.attributes('slot')).toBe('start');
      expect(spinner.attributes('aria-hidden')).toBe('true');
    });

    it('without `spinner`, «Save» never spins (the other six pages)', () => {
      const { hook } = mountFooter(state({ dirty: true, pending: true }));
      expect(hook('save').find('ion-spinner').exists()).toBe(false);
    });

    it('`saveIcon`: «Save» shows its icon, and the spinner instead of it while saving (Attendance)', async () => {
      const { hook, settings } = mountFooter(state({ dirty: true }), { spinner: true, saveIcon: 'lucide:save' });
      const icon = hook('save').get('ion-icon');
      expect(icon.attributes('slot')).toBe('start');
      expect(iconOf(icon.element)).toBe(resolveIcon('lucide:save'));
      settings.pending.value = true;
      await flushPromises();
      expect(hook('save').find('ion-icon').exists()).toBe(false);
      expect(hook('save').find('ion-spinner').exists()).toBe(true);
    });

    it('`saveIcon`: the icon is the one the page names, whichever it is', () => {
      const { hook } = mountFooter(state(), { saveIcon: 'ion:checkmark-outline' });
      // HubIcon paints an Ionicon by its name (the other sets, as `lucide:save` above, by their baked SVG).
      expect(propOf(hook('save').get('ion-icon').element, 'name')).toBe('checkmark-outline');
    });

    it('`allowUnchanged`: «Save» stays on with nothing to send, off only while saving (Attendance)', async () => {
      const { hook, settings } = mountFooter(state({ dirty: false }), { allowUnchanged: true });
      expect(disabled(hook('save').element)).toBe(false);
      await hook('save').trigger('click');
      expect(settings.save).toHaveBeenCalledTimes(1);
      settings.pending.value = true;
      await flushPromises();
      expect(disabled(hook('save').element)).toBe(true);
    });

    it('`readonly`: whoever may not change the settings has no «Save» (Attendance)', () => {
      const { wrapper, hook } = mountFooter(state({ dirty: true }), { readonly: true });
      expect(hook('save').exists()).toBe(false);
      expect(wrapper.find('.ep-settings-form-footer__actions').exists()).toBe(false);
    });
  });

  describe('with useSettingsForm', () => {
    afterEach(stopSettingsForms);

    interface Out {
      name: string;
    }
    type Form = Out;

    function mountPage(answer: (input: Partial<Out>) => Promise<Out>) {
      const data = shallowRef<Out>({ name: 'Old' });
      const { cmd, settings } = settingsFormOn<Out, Form, Partial<Out>>(data, answer, { toForm: (out: Out): Form => ({ name: out.name }) });
      const { hook } = mountFooter(settings, { errorHeading: 'The settings were not saved' });
      return { cmd, settings, hook };
    }

    it('takes what useSettingsForm gives as it is', () => {
      expectTypeOf<ReturnType<typeof useSettingsForm<Out, Form, Partial<Out>>>>().toMatchTypeOf<SettingsFormFooterState>();
    });

    it('a change turns «Save» on; «Save» sends it and says «saved»; another change takes «saved» away', async () => {
      const { cmd, settings, hook } = mountPage(async (input) => ({ name: input.name ?? 'Old' }));
      expect(disabled(hook('save').element)).toBe(true);
      settings.set('name', 'New');
      await flushPromises();
      expect(disabled(hook('save').element)).toBe(false);
      await hook('save').trigger('click');
      await flushPromises();
      expect(cmd.run).toHaveBeenCalledWith({ name: 'New' });
      expect(hook('saved').exists()).toBe(true);
      expect(disabled(hook('save').element)).toBe(true);
      settings.set('name', 'Newer');
      await flushPromises();
      expect(hook('saved').exists()).toBe(false);
    });

    it('a refusal by fields says itself in red until the person corrects something', async () => {
      const refusal: FormModalError = {
        code: 'invalid_payload',
        message: 'Check the highlighted details.',
        status: 422,
        fields: { name: 'Too long.' },
      };
      const { settings, hook } = mountPage(async () => Promise.reject(refusal));
      settings.set('name', 'A very long name');
      await flushPromises();
      await hook('save').trigger('click');
      await flushPromises();
      expect(hook('save-error').get('.body').text()).toBe('Check the highlighted details.');
      expect(hook('saved').exists()).toBe(false);
      settings.set('name', 'Short');
      await flushPromises();
      expect(hook('save-error').exists()).toBe(false);
    });
  });
});

describe('SettingsFormFooter: a refusal whose message is the reason of one of the page fields', () => {
  // A red warning before the amber one, a role with a name another role has: the server words the refusal and the
  // field's reason the same. The field says it; the red notice stays for what no field of the page says.
  afterEach(stopSettingsForms);

  const TAKEN = 'There is already a role with that name.';
  const taken = (fields: Record<string, string> = { name: TAKEN }): FormModalError => ({ status: 409, code: 'base.role_name_taken', message: TAKEN, fields });

  interface Out {
    name: string;
  }

  /** A settings page whose name field paints its refusal, as `SettingsNumberField` and the role editor do. */
  function mountMarkedPage(refusal: FormModalError) {
    const data = shallowRef<Out>({ name: 'Old' });
    const { settings } = settingsFormOn<Out, Out, Partial<Out>>(data, async () => Promise.reject(refusal), { toForm: (out: Out): Out => ({ name: out.name }) });
    const nameField = () => markedField(IonInput, 'name', settings.fieldErrors.value.name, { name: 'name' }) as VNode;
    const { wrapper, hook } = mountFooter(settings, { errorHeading: 'The settings were not saved' }, nameField);
    async function save(): Promise<void> {
      settings.set('name', 'Cashier');
      await flushPromises();
      await hook('save').trigger('click');
      await flushPromises();
    }
    return { wrapper, settings, hook, save };
  }

  it('is said once, under the field: no red notice repeats it', async () => {
    const { wrapper, hook, save } = mountMarkedPage(taken());
    await save();
    expect((wrapper.find('[data-testid="name"]').element as HTMLElement & { errorText?: string }).errorText).toBe(TAKEN);
    expect(hook('save-error').exists()).toBe(false);
    expect(wrapper.text().split(TAKEN)).toHaveLength(1);
  });

  it('never shows up, not even for a moment, while the refusal lands', async () => {
    const { wrapper, hook, save } = mountMarkedPage(taken());
    const added: Element[] = [];
    const watcher = new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) added.push(node);
    });
    watcher.observe(wrapper.element, { childList: true, subtree: true });
    await save();
    watcher.disconnect();
    expect(added.filter((node) => node.matches('[data-testid="demo-settings-save-error"]'))).toEqual([]);
    expect(hook('save-error').exists()).toBe(false);
  });

  it('a field the page does not paint keeps the reason in the red notice (a role that allows more than its editor)', async () => {
    const { hook, save } = mountMarkedPage(taken({ states: TAKEN }));
    await save();
    expect(hook('save-error').text()).toContain(TAKEN);
  });

  it('«Save» refused brings into view the field it marks, further up the page', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const settings = state({ dirty: true });
    const { hook } = mountFooter(settings, {}, () => h('p', { class: 'ion-invalid', 'data-testid': 'marked' }, 'A field'));
    await hook('save').trigger('click');
    await flushPromises();
    expect((scrolled.mock.contexts as Element[]).map((el) => el.getAttribute('data-testid'))).toEqual(['marked']);
    settings.saved.value = true;
    await hook('save').trigger('click');
    await flushPromises();
    expect(scrolled).toHaveBeenCalledTimes(1);
    scrolled.mockRestore();
  });

  it('«Save» refused as a whole brings its own notice into view, not another red one of the page', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const settings = state({ dirty: true, showsError: true, error: REFUSED });
    const { hook } = mountFooter(settings, {}, () => h('p', { class: 'inline-feedback', 'data-tone': 'danger' }, 'The map could not be read.'));
    await hook('save').trigger('click');
    await flushPromises();
    expect((scrolled.mock.contexts as Element[]).map((el) => el.getAttribute('data-testid'))).toEqual(['demo-settings-save-error']);
    scrolled.mockRestore();
  });
});
