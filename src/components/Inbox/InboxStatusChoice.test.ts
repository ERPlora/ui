// The status buttons of a shared inbox's conversation, the same in the WhatsApp and the email inboxes: Open, Pending
// and Closed, the current one pressed. Choosing another asks the page; choosing the one it already has asks nothing.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import * as components from '../index';
import InboxStatusChoice from './InboxStatusChoice.vue';
import type { InboxStatus } from './types';

const mounted: VueWrapper[] = [];

function mountChoice(status: InboxStatus = 'open', locale = 'en'): VueWrapper {
  const wrapper = mount(InboxStatusChoice, {
    props: { status, testid: 'inbox-status' },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

const segment = (wrapper: VueWrapper) => wrapper.get('[data-testid="inbox-status-choice"]');

async function choose(wrapper: VueWrapper, value: unknown): Promise<void> {
  segment(wrapper).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
  await nextTick();
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('InboxStatusChoice', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.InboxStatusChoice).toBe(InboxStatusChoice);
  });

  it('offers Open, Pending and Closed, with the current one chosen', () => {
    const wrapper = mountChoice('pending');
    expect(wrapper.text()).toContain('Status');
    expect((segment(wrapper).element as HTMLElement & { value?: string }).value).toBe('pending');
    const buttons = ['open', 'pending', 'closed'].map((status) => wrapper.get(`[data-testid="inbox-status-${status}"]`).text());
    expect(buttons).toEqual(['Open', 'Pending', 'Closed']);
  });

  it('asks for another status, never for the one it has nor for something that is not one', async () => {
    const wrapper = mountChoice('open');
    await choose(wrapper, 'open');
    await choose(wrapper, 'archived');
    await choose(wrapper, undefined);
    await choose(wrapper, 'closed');
    expect(wrapper.emitted('change')).toEqual([['closed']]);
  });

  it('speaks Spanish to a Spanish team', () => {
    const wrapper = mountChoice('open', 'es');
    expect(wrapper.text()).toContain('Estado');
    expect(['open', 'pending', 'closed'].map((status) => wrapper.get(`[data-testid="inbox-status-${status}"]`).text())).toEqual([
      'Abierta',
      'Pendiente',
      'Cerrada',
    ]);
  });
});
