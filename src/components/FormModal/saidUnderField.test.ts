import { IonInput } from '@ionic/vue';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef, useTemplateRef } from 'vue';

import { markedField } from './__tests__/form-modal';
import { useSaidUnderAField } from './saidUnderField';
import type { FormModalError } from './types';

const INVALID = 'This is not a valid number.';
const byField = (fields: Record<string, string>, message = INVALID): FormModalError => ({ status: 422, code: 'invalid_payload', message, fields });

/** A page with one field, painting the reason the refusal gives it, and its own notice only while `said` is false. */
function mountPage(painted: boolean) {
  const error = shallowRef<FormModalError | null>(null);
  const seen: boolean[] = [];
  const Page = defineComponent({
    setup() {
      const said = useSaidUnderAField(useTemplateRef<HTMLElement>('form'), error);
      return () => {
        seen.push(said.value);
        const reason = painted ? error.value?.fields?.phone : undefined;
        return h('form', { ref: 'form' }, [
          !said.value && error.value ? h('p', { 'data-testid': 'notice' }, error.value.message) : null,
          markedField(IonInput, 'phone', reason, { name: 'phone' }),
        ]);
      };
    },
  });
  return { wrapper: mount(Page, { attachTo: document.body }), error, seen };
}

describe('useSaidUnderAField', () => {
  it('a refusal whose message a field of the form says under itself: the page needs no notice repeating it', async () => {
    const { wrapper, error, seen } = mountPage(true);
    error.value = byField({ phone: INVALID });
    await flushPromises();
    expect(wrapper.find('[data-testid="notice"]').exists()).toBe(false);
    expect(seen.slice(1), 'never shown for a moment while the refusal lands').not.toContain(false);
    wrapper.unmount();
  });

  it('the reason of a field the form does not paint stays in the notice, said once', async () => {
    const { wrapper, error } = mountPage(false);
    error.value = byField({ phone: INVALID });
    await flushPromises();
    expect(wrapper.get('[data-testid="notice"]').text()).toBe(INVALID);
    wrapper.unmount();
  });

  it('a message that is no field’s reason, or no refusal at all, is never taken as said under a field', async () => {
    const { wrapper, error } = mountPage(true);
    error.value = byField({ phone: INVALID }, 'Check the highlighted details.');
    await flushPromises();
    expect(wrapper.get('[data-testid="notice"]').text()).toBe('Check the highlighted details.');
    error.value = null;
    await flushPromises();
    expect(wrapper.find('[data-testid="notice"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
