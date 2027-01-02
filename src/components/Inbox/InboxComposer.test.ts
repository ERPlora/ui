import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, nextTick } from 'vue';

import { componentCss, declaration } from '../__tests__/themeContrast';
import * as components from '../index';
import { MODES, mountPiece, prop, unmountAll } from './__tests__/harness';
import InboxComposer from './InboxComposer.vue';
import InboxComposerFoot from './InboxComposerFoot.vue';
import InboxComposerMode from './InboxComposerMode.vue';
import InboxNoteForm from './InboxNoteForm.vue';

type Box = HTMLElement & { value?: string; placeholder?: string; readonly?: boolean };

const COMPOSER_CSS = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'InboxComposer.vue'));

/** Mounted as a page uses it: `v-model`, `v-model:open` and `v-model:mode`. */
function mountComposer(props: Record<string, unknown> = {}, slots: Record<string, (props: never) => unknown> = {}, locale = 'en'): VueWrapper {
  const model = (name: string) => (value: unknown) => wrapper.setProps({ [name]: value });
  const wrapper: VueWrapper = mountPiece(InboxComposer, {
    props: {
      modes: MODES,
      mode: 'reply',
      open: true,
      modelValue: '',
      testid: 'composer',
      'onUpdate:open': model('open'),
      'onUpdate:mode': model('mode'),
      'onUpdate:modelValue': model('modelValue'),
      'onUpdate:note': model('note'),
      ...props,
    },
    slots,
    locale,
  });
  return wrapper;
}

const part = (wrapper: VueWrapper, name: string) => wrapper.find(`[data-testid="composer-${name}"]`);
const box = (wrapper: VueWrapper) => part(wrapper, 'text').element as Box;
const foot = (wrapper: VueWrapper) => wrapper.getComponent(InboxComposerFoot);
const order = (wrapper: VueWrapper) => [...wrapper.element.querySelectorAll('[data-testid]')].map((each) => each.getAttribute('data-testid'));

/** Enter, with the keys of `init`, pressed in the text. */
function press(wrapper: VueWrapper, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init });
  box(wrapper).dispatchEvent(event);
  return event;
}

afterEach(unmountAll);

describe('InboxComposer', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.InboxComposer).toBe(InboxComposer);
  });

  describe('folded', () => {
    it('is a line that invites to write, with the other ways beside it, and the banner above', () => {
      const wrapper = mountComposer({ open: false }, { banner: () => h('p', { 'data-testid': 'banner' }) });
      expect(part(wrapper, 'invite').text()).toBe('Write a reply…');
      expect(order(wrapper)).toEqual(['banner', 'composer-invite', 'composer-shortcut-reply-all', 'composer-shortcut-forward', 'composer-shortcut-note']);
      expect(part(mountComposer({ open: false }, {}, 'es'), 'invite').text()).toBe('Escribe una respuesta…');
      expect(part(mountComposer({ open: false, invite: 'Write a message…' }), 'invite').text()).toBe('Write a message…');
    });

    it('opens in the way picked', async () => {
      const wrapper = mountComposer({ open: false, mode: 'note' });
      await part(wrapper, 'invite').trigger('click');
      expect([prop(wrapper, 'open'), prop(wrapper, 'mode')]).toEqual([true, 'reply']);
      const other = mountComposer({ open: false });
      await part(other, 'shortcut-reply-all').trigger('click');
      expect([prop(other, 'open'), prop(other, 'mode')]).toEqual([true, 'reply-all']);
    });

    it('puts the cursor in the text once it opens', async () => {
      const wrapper = mountComposer({ open: false });
      await part(wrapper, 'invite').trigger('click');
      await nextTick();
      await nextTick();
      expect(document.activeElement?.closest('[data-testid="composer-text"]')).not.toBeNull();
    });

    it('puts the cursor in the note once it opens in a way of internal notes', async () => {
      const wrapper = mountComposer({ open: false });
      await part(wrapper, 'shortcut-note').trigger('click');
      await nextTick();
      await nextTick();
      expect(document.activeElement?.closest('[data-testid="composer-note"]')).not.toBeNull();
    });

    it('lets its column shrink below the invite, so a narrow phone cuts the line with «…» instead of widening the page', () => {
      // A grid column without a declared size never gets narrower than the whole unwrapped invite.
      expect(declaration(COMPOSER_CSS, '.inbox-composer-folded', 'grid-template-columns')).toBe('minmax(0, 1fr)');
    });
  });

  describe('open', () => {
    it('is a group named for its way, with the way to change it, the channel’s fields, the text and the bar', () => {
      const wrapper = mountComposer({}, {
        banner: () => h('p', { 'data-testid': 'banner' }),
        fields: () => h('p', { 'data-testid': 'fields' }),
        files: () => h('p', { 'data-testid': 'files' }),
      });
      expect(order(wrapper).slice(0, 5)).toEqual(['banner', 'composer-mode', 'fields', 'composer-text', 'files']);
      expect(wrapper.get('[data-testid="composer"]').attributes()).toMatchObject({ role: 'group', 'aria-label': 'Reply' });
      expect(wrapper.getComponent(InboxComposerMode).props()).toMatchObject({ modes: MODES, mode: 'reply', disabled: false });
      expect(box(wrapper)).toMatchObject({ placeholder: 'Write your reply' });
      expect(box(wrapper).getAttribute('aria-label')).toBe('Reply');
    });

    it('has no way to change with a single one', () => {
      expect(part(mountComposer({ modes: MODES.slice(0, 1) }), 'mode').exists()).toBe(false);
    });

    it('switches the way from its menu', async () => {
      const wrapper = mountComposer();
      wrapper.getComponent(InboxComposerMode).vm.$emit('update:mode', 'reply-all');
      await nextTick();
      expect(prop(wrapper, 'mode')).toBe('reply-all');
      expect(wrapper.get('[data-testid="composer"]').attributes('aria-label')).toBe('Reply all');
    });

    it('hands what is typed to the page, with its own placeholder if it gives one', () => {
      const wrapper = mountComposer({ placeholder: 'Write your message' });
      expect(box(wrapper).placeholder).toBe('Write your message');
      box(wrapper).dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hola, Lucía' } }));
      box(wrapper).dispatchEvent(new CustomEvent('ionInput', { detail: { value: null } }));
      expect(wrapper.emitted('update:modelValue')).toEqual([['Hola, Lucía'], ['']]);
    });

    it('in a way of internal notes, is the note box in place of the reply, its text held by the page', () => {
      const wrapper = mountComposer({ mode: 'note', note: 'Prefers the terrace', notePending: true, noteError: 'Too long.' }, { fields: () => h('p', { 'data-testid': 'fields' }) });
      const form = wrapper.getComponent(InboxNoteForm);
      expect(form.props()).toMatchObject({ modelValue: 'Prefers the terrace', pending: true, error: 'Too long.', cancelable: true, testid: 'composer' });
      expect(order(wrapper)).toEqual(['composer-mode', 'composer-note', 'composer-note-error', 'composer-cancel-note', 'composer-add-note']);
      form.vm.$emit('update:modelValue', 'Prefers the window');
      form.vm.$emit('submit', 'Prefers the window');
      expect(wrapper.emitted('update:note')).toEqual([['Prefers the window']]);
      expect(wrapper.emitted('add-note')).toEqual([['Prefers the window']]);
    });

    it('«Cancel» on the note folds the composer', async () => {
      const wrapper = mountComposer({ mode: 'note' });
      wrapper.getComponent(InboxNoteForm).vm.$emit('cancel');
      await nextTick();
      expect(prop(wrapper, 'open')).toBe(false);
    });
  });

  describe('sending', () => {
    it('sends with words written, or when the page says it is ready', () => {
      expect(foot(mountComposer({ modelValue: '  ' })).props('sendable')).toBe(false);
      expect(foot(mountComposer({ modelValue: 'Hola' })).props('sendable')).toBe(true);
      expect(foot(mountComposer({ modelValue: 'Hola', canSend: false })).props('sendable')).toBe(false);
      expect(foot(mountComposer({ modelValue: '', canSend: true })).props('sendable')).toBe(true);
    });

    it('sends with Ctrl+Enter or ⌘+Enter; Enter alone is a new line', () => {
      const wrapper = mountComposer({ modelValue: 'Hola' });
      expect(press(wrapper, {}).defaultPrevented).toBe(false);
      expect(press(wrapper, { ctrlKey: true }).defaultPrevented).toBe(true);
      press(wrapper, { metaKey: true });
      expect(wrapper.emitted('send')).toHaveLength(2);
      const empty = mountComposer({ modelValue: '' });
      press(empty, { ctrlKey: true });
      expect(empty.emitted('send')).toBeUndefined();
    });

    it('while the message is on its way, keeps the text, locked, and sends nothing more', () => {
      const wrapper = mountComposer({ modelValue: 'Hola', sending: true });
      expect(box(wrapper).readonly).toBe(true);
      expect(foot(wrapper).props()).toMatchObject({ sending: true, sendable: false });
      press(wrapper, { ctrlKey: true });
      expect(wrapper.emitted('send')).toBeUndefined();
    });

    it('says it could not send, keeps what was written and offers to try again', async () => {
      const wrapper = mountComposer({ modelValue: 'Hola', error: 'The server of hola@casalumbre.example does not answer.' });
      const error = part(wrapper, 'error');
      expect(error.text()).toContain('Couldn’t send. What you wrote is still here.');
      expect(error.text()).toContain('The server of hola@casalumbre.example does not answer.');
      await part(wrapper, 'retry').trigger('click');
      expect(wrapper.emitted('send')).toHaveLength(1);
      expect(part(mountComposer({ error: 'x' }, {}, 'es'), 'retry').text()).toBe('Reintentar');
    });

    it('does not try again while the message is on its way or the composer is locked', async () => {
      for (const state of [{ sending: true }, { disabled: true }]) {
        const wrapper = mountComposer({ modelValue: 'Hola', error: 'No answer.', ...state });
        expect((part(wrapper, 'retry').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
        await part(wrapper, 'retry').trigger('click');
        expect(wrapper.emitted('send')).toBeUndefined();
      }
    });

    it('tells «Send later» whether the message can be sent', () => {
      const later = (props: Record<string, unknown>) =>
        mountComposer(props, { later: ({ sendable }: { sendable: boolean }) => h('button', { 'data-testid': 'later', 'data-sendable': String(sendable) }) })
          .get('[data-testid="later"]')
          .attributes('data-sendable');
      const states = [{ modelValue: 'Hola' }, { modelValue: '' }, { modelValue: 'Hola', sending: true }, { modelValue: 'Hola', disabled: true }];
      expect(states.map(later)).toEqual(['true', 'false', 'false', 'false']);
    });
  });

  it('locked, shows the reply but nothing can be written or sent in it; an internal note can still be left', async () => {
    const wrapper = mountComposer({ modelValue: 'Hola, Héctor', disabled: true });
    expect(box(wrapper)).toMatchObject({ value: 'Hola, Héctor', readonly: true });
    expect(foot(wrapper).props()).toMatchObject({ disabled: true, sendable: false });
    press(wrapper, { ctrlKey: true });
    expect(wrapper.emitted('send')).toBeUndefined();
    // The reply is locked, not the conversation: the way changes and the note is written and added.
    expect(wrapper.getComponent(InboxComposerMode).props('disabled')).toBe(false);
    wrapper.getComponent(InboxComposerMode).vm.$emit('update:mode', 'note');
    await nextTick();
    const note = wrapper.getComponent(InboxNoteForm);
    note.vm.$emit('update:modelValue', 'Call her tomorrow');
    note.vm.$emit('submit', 'Call her tomorrow');
    await nextTick();
    expect(wrapper.emitted('update:note')).toEqual([['Call her tomorrow']]);
    expect(wrapper.emitted('add-note')).toEqual([['Call her tomorrow']]);
  });

  it('while the message is on its way, the way does not change either', () => {
    expect(mountComposer({ modelValue: 'Hola', sending: true }).getComponent(InboxComposerMode).props('disabled')).toBe(true);
  });

  it('marks the assistant’s draft, with «Undo»', async () => {
    expect(part(mountComposer(), 'assistant-draft').exists()).toBe(false);
    const wrapper = mountComposer({ modelValue: 'Hola', assistantDraft: true });
    expect(part(wrapper, 'assistant-draft').text()).toContain('Assistant’s draft');
    await part(wrapper, 'undo-assistant').trigger('click');
    expect(wrapper.emitted('undo-assistant')).toHaveLength(1);
    expect(part(mountComposer({ assistantDraft: true }, {}, 'es'), 'assistant-draft').text()).toContain('Borrador del asistente');
  });

  it('marks for a moment the part of the text the assistant just changed, over the text and unheard', () => {
    expect(part(mountComposer({ modelValue: 'Hola' }), 'changed').exists()).toBe(false);
    const wrapper = mountComposer({ modelValue: 'Hola Lucía,\nel jueves a las 10.', changed: { start: 12, end: 30 } });
    const changed = part(wrapper, 'changed');
    expect(changed.attributes('aria-hidden')).toBe('true');
    expect(changed.text()).toBe('Hola Lucía,\nel jueves a las 10.');
    expect(changed.find('mark').text()).toBe('el jueves a las 10');
    expect(changed.classes(), 'its lines break where the text box breaks them').toContain('ep-text-as-textarea');
  });

  it('marks nothing while the text is locked, nor past its end', () => {
    expect(part(mountComposer({ modelValue: 'Hola', changed: { start: 0, end: 4 }, sending: true }), 'changed').exists()).toBe(false);
    expect(part(mountComposer({ modelValue: 'Hola', changed: { start: 2, end: 9 } }), 'changed').exists()).toBe(false);
  });

  it('folds the quoted text behind «…», which shows and hides it', async () => {
    expect(part(mountComposer(), 'quote-toggle').exists()).toBe(false);
    const wrapper = mountComposer({}, { quote: () => h('p', { 'data-testid': 'quote' }, 'On Tue, Lucía wrote:') });
    const toggle = () => part(wrapper, 'quote-toggle');
    expect([toggle().attributes('aria-label'), toggle().attributes('title')]).toEqual(['Show the quoted text', 'Show the quoted text']);
    expect(wrapper.find('[data-testid="quote"]').exists()).toBe(false);
    await toggle().trigger('click');
    expect(wrapper.find('[data-testid="quote"]').exists()).toBe(true);
    // Ionic hands the new name to its inner button and keeps the title on the element.
    expect(toggle().attributes('title')).toBe('Hide the quoted text');
  });

  it('hands its bar what the channel offers and passes on what is asked there', () => {
    const wrapper = mountComposer({ attachable: true, accept: 'image/*', assistant: true, draftState: 'saved', savedTime: '12:41' });
    expect(foot(wrapper).props()).toMatchObject({ attachable: true, accept: 'image/*', assistant: true, draftState: 'saved', savedTime: '12:41' });
    const file = new File(['x'], 'x.pdf');
    foot(wrapper).vm.$emit('files', [file]);
    foot(wrapper).vm.$emit('assist');
    foot(wrapper).vm.$emit('discard');
    foot(wrapper).vm.$emit('send');
    expect([wrapper.emitted('files'), wrapper.emitted('assist'), wrapper.emitted('discard')]).toEqual([[[[file]]], [[]], [[]]]);
    expect(wrapper.emitted('send')).toBeUndefined();
  });

  it('sends from its bar when ready', () => {
    const wrapper = mountComposer({ modelValue: 'Hola' });
    foot(wrapper).vm.$emit('send');
    expect(wrapper.emitted('send')).toHaveLength(1);
  });
});
