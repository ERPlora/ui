// «Assigned to» of a shared inbox's conversation, the same in the WhatsApp and the email inboxes: whoever may assign
// anybody chooses from the team; everybody else reads who has it. «Assign to me» is offered unless it is already
// theirs, and «Remove assignment» only to whoever may assign anybody or to whoever has it. It only asks: the page runs
// the order.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import Combo from '../Combo/Combo.vue';
import * as components from '../index';
import InboxAssignee from './InboxAssignee.vue';

const ME = 'u-luis';
const MARTA = { id: 'u-marta', name: 'Marta' };
const mounted: VueWrapper[] = [];

function mountAssignee(props: Record<string, unknown> = {}, locale = 'en'): VueWrapper {
  const wrapper = mount(InboxAssignee, {
    props: { assignee: null, me: ME, canAssign: false, search: vi.fn().mockResolvedValue([]), testid: 'inbox', ...props },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

const part = (wrapper: VueWrapper, name: string) => wrapper.find(`[data-testid="inbox-${name}"]`);
const disabled = (wrapper: VueWrapper, name: string) => (part(wrapper, name).element as HTMLElement & { disabled?: boolean }).disabled;

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('InboxAssignee', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.InboxAssignee).toBe(InboxAssignee);
  });

  it('tells whoever may not assign anybody who has it, or «Nobody»', () => {
    expect(part(mountAssignee({ assignee: MARTA }), 'assigned').text()).toBe('Marta');
    const free = mountAssignee();
    expect(part(free, 'assigned').text()).toBe('Nobody');
    expect(free.text()).toContain('Assigned to');
    expect(free.findComponent(Combo).exists()).toBe(false);
  });

  it('lets whoever may assign anybody choose from the team, starting from who has it', async () => {
    const search = vi.fn().mockResolvedValue([MARTA]);
    const wrapper = mountAssignee({ assignee: MARTA, canAssign: true, search });
    const combo = wrapper.findComponent(Combo);
    expect(combo.props()).toMatchObject({ modelValue: { id: 'u-marta', label: 'Marta' }, search, ariaLabel: 'Assigned to', clearable: false });
    // The row already says «Assigned to»: the field does not float a second one.
    expect(combo.props('label')).toBeUndefined();
    expect(wrapper.text().match(/Assigned to/g)).toHaveLength(1);
    expect(combo.props()).toMatchObject({ placeholder: 'Choose a person…', emptyLabel: 'Nobody matches', testid: 'inbox-assignee' });
    expect(part(wrapper, 'assigned').exists()).toBe(false);
    combo.vm.$emit('update:modelValue', { id: 'u-ana', label: 'Ana' });
    combo.vm.$emit('update:modelValue', null);
    expect(wrapper.emitted('assign')).toEqual([['u-ana']]);
    expect(wrapper.emitted('unassign')).toEqual([[]]);
  });

  it('offers «Assign to me» unless it is already theirs', async () => {
    const wrapper = mountAssignee({ assignee: MARTA });
    const button = part(wrapper, 'assign-me');
    expect(button.text()).toBe('Assign to me');
    await button.trigger('click');
    expect(wrapper.emitted('assignToMe')).toEqual([[]]);
    expect(part(mountAssignee({ assignee: { id: ME, name: 'Luis' } }), 'assign-me').exists()).toBe(false);
  });

  it('offers «Remove assignment» to whoever has it or may assign anybody, never on a free one', async () => {
    const mine = mountAssignee({ assignee: { id: ME, name: 'Luis' } });
    expect(part(mine, 'unassign').text()).toBe('Remove assignment');
    await part(mine, 'unassign').trigger('click');
    expect(mine.emitted('unassign')).toEqual([[]]);
    expect(part(mountAssignee({ assignee: MARTA }), 'unassign').exists()).toBe(false);
    expect(part(mountAssignee({ assignee: MARTA, canAssign: true }), 'unassign').exists()).toBe(true);
    expect(part(mountAssignee({ canAssign: true }), 'unassign').exists()).toBe(false);
  });

  it('holds its buttons while an assignment is being saved', () => {
    const wrapper = mountAssignee({ assignee: { id: ME, name: 'Luis' }, canAssign: true, pending: true });
    expect(disabled(wrapper, 'unassign')).toBe(true);
    expect(disabled(mountAssignee({ pending: true }), 'assign-me')).toBe(true);
    expect(disabled(mountAssignee(), 'assign-me')).toBe(false);
  });

  it('speaks Spanish to a Spanish team', () => {
    const wrapper = mountAssignee({ assignee: { id: ME, name: 'Luis' } }, 'es');
    expect(wrapper.text()).toContain('Asignada a');
    expect(part(wrapper, 'unassign').text()).toBe('Quitar asignación');
    expect(part(mountAssignee({}, 'es'), 'assign-me').text()).toBe('Asignármela');
    expect(part(mountAssignee({}, 'es'), 'assigned').text()).toBe('Nadie');
  });
});
