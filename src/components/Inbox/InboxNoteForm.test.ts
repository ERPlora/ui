// The «Internal note» tab of a shared inbox's composer, the same in the WhatsApp and the email inboxes: a box for a
// note only the team sees and «Add note», which waits for some text and for the last note to be saved. Ctrl+Enter
// (⌘+Enter) adds it too. The page keeps the text, runs the order, clears the box once it is saved and passes the
// refusal, said under the box.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import * as components from '../index';
import InboxNoteForm from './InboxNoteForm.vue';

type Control = HTMLElement & { value?: string; disabled?: boolean; label?: string; placeholder?: string; maxlength?: number };

const mounted: VueWrapper[] = [];

function mountForm(props: Record<string, unknown> = {}, locale = 'en'): VueWrapper {
  const wrapper = mount(InboxNoteForm, {
    props: { modelValue: '', testid: 'inbox', ...props },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

const box = (wrapper: VueWrapper) => wrapper.get('[data-testid="inbox-note"]').element as Control;
const add = (wrapper: VueWrapper) => wrapper.get('[data-testid="inbox-add-note"]');

function key(wrapper: VueWrapper, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  box(wrapper).dispatchEvent(event);
  return event;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('InboxNoteForm', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.InboxNoteForm).toBe(InboxNoteForm);
  });

  it('is a box for a note only the team sees, with «Add note»', () => {
    const wrapper = mountForm({ modelValue: 'Prefers afternoons' });
    expect(box(wrapper)).toMatchObject({ value: 'Prefers afternoons', label: 'Internal note', placeholder: 'Write a note only the team sees…' });
    expect(box(wrapper).maxlength).toBe(5000);
    expect(add(wrapper).text()).toBe('Add note');
  });

  it('hands what is typed to the page', () => {
    const wrapper = mountForm();
    box(wrapper).dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Call her' } }));
    box(wrapper).dispatchEvent(new CustomEvent('ionInput', { detail: { value: null } }));
    expect(wrapper.emitted('update:modelValue')).toEqual([['Call her'], ['']]);
  });

  it('adds the note without its surrounding blanks, only with some text and not while one is being saved', async () => {
    expect((add(mountForm({ modelValue: '   ' })).element as Control).disabled).toBe(true);
    expect((add(mountForm({ modelValue: 'Call her', pending: true })).element as Control).disabled).toBe(true);
    const wrapper = mountForm({ modelValue: '  Call her \n' });
    expect((add(wrapper).element as Control).disabled).toBe(false);
    await add(wrapper).trigger('click');
    expect(wrapper.emitted('submit')).toEqual([['Call her']]);
  });

  it('adds it with Ctrl+Enter or ⌘+Enter; Enter alone is a new line', () => {
    const wrapper = mountForm({ modelValue: 'Call her' });
    expect(key(wrapper, { key: 'Enter' }).defaultPrevented).toBe(false);
    expect(key(wrapper, { key: 'Enter', ctrlKey: true }).defaultPrevented).toBe(true);
    key(wrapper, { key: 'Enter', metaKey: true });
    expect(wrapper.emitted('submit')).toEqual([['Call her'], ['Call her']]);
    const empty = mountForm({ modelValue: ' ' });
    key(empty, { key: 'Enter', ctrlKey: true });
    const saving = mountForm({ modelValue: 'Call her', pending: true });
    key(saving, { key: 'Enter', ctrlKey: true });
    expect([empty.emitted('submit'), saving.emitted('submit')]).toEqual([undefined, undefined]);
  });

  it('says why the note was not added, under the box', () => {
    expect(mountForm().find('[data-testid="inbox-note-error"]').exists()).toBe(false);
    const wrapper = mountForm({ error: 'The note is too long.' });
    expect(wrapper.get('[data-testid="inbox-note-error"]').text()).toContain('The note is too long.');
  });

  it('offers «Cancel» before «Add note» when the composer can fold, and asks for it', async () => {
    expect(mountForm().find('[data-testid="inbox-cancel-note"]').exists()).toBe(false);
    const wrapper = mountForm({ cancelable: true });
    const buttons = wrapper.findAll('.inbox-note-form__actions ion-button').map((each) => each.attributes('data-testid'));
    expect(buttons).toEqual(['inbox-cancel-note', 'inbox-add-note']);
    expect(wrapper.get('[data-testid="inbox-cancel-note"]').text()).toBe('Cancel');
    expect(mountForm({ cancelable: true }, 'es').get('[data-testid="inbox-cancel-note"]').text()).toBe('Cancelar');
    await wrapper.get('[data-testid="inbox-cancel-note"]').trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('speaks Spanish to a Spanish team', () => {
    const wrapper = mountForm({}, 'es');
    expect(box(wrapper)).toMatchObject({ label: 'Nota interna', placeholder: 'Escribe una nota que solo ve el equipo…' });
    expect(add(wrapper).text()).toBe('Añadir nota');
  });
});
