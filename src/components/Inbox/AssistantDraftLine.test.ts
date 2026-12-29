import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import AssistantDraftLine from './AssistantDraftLine.vue';

const line = (props: { disabled?: boolean } = {}, locale = 'en') =>
  mount(AssistantDraftLine, { props: { testid: 'box', ...props }, global: { plugins: [createShellI18n({ locale })] } });

describe('AssistantDraftLine', () => {
  it('says the text is the assistant’s and takes it back with «Undo»', async () => {
    const wrapper = line();
    expect(wrapper.get('[data-testid="box-assistant-draft"]').text()).toContain('Assistant’s draft');
    await wrapper.get('[data-testid="box-undo-assistant"]').trigger('click');
    expect(wrapper.emitted('undo')).toHaveLength(1);
    expect(line({}, 'es').text()).toContain('Borrador del asistente');
  });

  it('takes nothing back while the box is locked', () => {
    expect((line({ disabled: true }).get('[data-testid="box-undo-assistant"]').element as HTMLButtonElement).disabled).toBe(true);
  });
});
