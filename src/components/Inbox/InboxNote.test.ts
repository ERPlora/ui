// An internal note in a shared inbox's thread, the same in the WhatsApp and the email inboxes: «Internal note» on a
// yellow card, its text as written, who wrote it and when, and, for whoever may, the bin to delete it. The bin only
// asks: the page confirms and runs the order.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import * as components from '../index';
import InboxNote from './InboxNote.vue';

const NOTE = { text: 'Call her back\nafter 5 pm', author: 'Ana', at: '2026-10-15T09:55:00Z', time: '10:55' };
const mounted: VueWrapper[] = [];

function mountNote(props: Record<string, unknown> = {}, locale = 'en'): VueWrapper {
  const wrapper = mount(InboxNote, {
    props: { ...NOTE, testid: 'inbox-note', ...props },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('InboxNote', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.InboxNote).toBe(InboxNote);
  });

  it('says it is an internal note, with its text, its author and its time', () => {
    const note = mountNote().get('[data-testid="inbox-note"]');
    expect(note.attributes('data-side')).toBe('note');
    expect(note.text()).toContain('Internal note');
    expect(note.get('p').text()).toBe('Call her back\nafter 5 pm');
    expect(note.text()).toContain('Ana');
    expect(note.get('time').attributes('datetime')).toBe('2026-10-15T09:55:00Z');
    expect(note.get('time').text()).toBe('10:55');
  });

  it('offers the bin only to whoever may delete it, as an icon named «Delete note»', async () => {
    expect(mountNote().find('[data-testid="inbox-note-delete"]').exists()).toBe(false);
    const wrapper = mountNote({ canDelete: true });
    const bin = wrapper.get('[data-testid="inbox-note-delete"]');
    expect(bin.text()).toBe('');
    expect([bin.attributes('aria-label'), bin.attributes('title')]).toEqual(['Delete note', 'Delete note']);
    await bin.trigger('click');
    expect(wrapper.emitted('delete')).toEqual([[]]);
  });

  it('speaks Spanish to a Spanish team', () => {
    const wrapper = mountNote({ canDelete: true }, 'es');
    expect(wrapper.text()).toContain('Nota interna');
    expect(wrapper.get('[data-testid="inbox-note-delete"]').attributes('aria-label')).toBe('Borrar nota');
  });
});
