import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import { TimeField } from '../DateTimeField';
import { accessibleName } from '../FormModal/__tests__/form-modal';
import * as components from '../index';
import OpenHours from './OpenHours.vue';

const LABELS = { opensLabel: 'Opens', closesLabel: 'Closes', removeLabel: 'Remove interval' };
const HOOKS = { opensTestid: 'mon-opens', closesTestid: 'mon-closes', removeTestid: 'mon-remove' };

const row = (props: Record<string, unknown> = {}): VueWrapper =>
  mount(OpenHours, {
    props: { opens: '09:00', closes: '14:00', ...LABELS, ...HOOKS, ...props },
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });

const fields = (wrapper: VueWrapper) => wrapper.findAllComponents(TimeField);
const cross = (wrapper: VueWrapper) => wrapper.get<HTMLElement & { disabled?: boolean }>('[data-testid=mon-remove]');

describe('OpenHours', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.OpenHours).toBe(OpenHours);
  });

  it('holds when it opens and when it closes, both required, and says which one was picked', () => {
    const wrapper = row();
    expect(fields(wrapper).map((field) => field.props())).toMatchObject([
      { testid: 'mon-opens', label: 'Opens', modelValue: '09:00', required: true },
      { testid: 'mon-closes', label: 'Closes', modelValue: '14:00', required: true },
    ]);
    fields(wrapper)[0].vm.$emit('update:modelValue', '10:00');
    fields(wrapper)[1].vm.$emit('update:modelValue', '15:00');
    expect([wrapper.emitted('opens'), wrapper.emitted('closes')]).toEqual([[['10:00']], [['15:00']]]);
  });

  it('is removed with a cross, its icon alone, that says so', async () => {
    const wrapper = row();
    const button = cross(wrapper);
    expect([accessibleName(button.element), button.attributes('title'), button.text()]).toEqual(['Remove interval', 'Remove interval', '']);
    await button.trigger('click');
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });

  it('says why it was refused under when it closes', () => {
    const wrapper = row({ error: 'Opening and closing times must differ.' });
    expect(fields(wrapper).map((field) => field.props('errorText'))).toEqual([undefined, 'Opening and closing times must differ.']);
    expect(wrapper.get('[data-testid=mon-closes]').classes()).toContain('ion-invalid');
  });

  it('can stay in place, or be read only', () => {
    const disabled = (props: Record<string, unknown>) => {
      const wrapper = row(props);
      return [...fields(wrapper).map((field) => field.props('disabled')), cross(wrapper).element.disabled];
    };
    expect(disabled({})).toEqual([false, false, false]);
    expect(disabled({ keep: true })).toEqual([false, false, true]);
    expect(disabled({ disabled: true })).toEqual([true, true, true]);
  });
});
