import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IonInput } from '@ionic/vue';

import { byTestId, click, markedField, mountModal, settle, submitButton, unmountModals, type Props } from './__tests__/form-modal';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

afterEach(unmountModals);

// What was corrected comes back only with the answer to a new try, as React Hook Form and Formik do: a press the page
// stops before sending (what the window judges by itself, a colour that is none) leaves the server's last refusal as
// the person corrected it, since nobody has judged those fields again.
describe('FormModal: a refusal is said again by the answer of a try, not by the press', () => {
  const REFUSED = {
    status: 422,
    code: 'invalid_payload',
    message: 'Check the highlighted details.',
    fields: { name: 'This field is required.', email: 'Not a valid email.' },
  };
  type FieldErrors = Readonly<Record<string, string>>;
  const notice = (w: VueWrapper) => w.find('.ep-form-modal__error');

  async function corrected(): Promise<{ wrapper: VueWrapper; seen: FieldErrors[] }> {
    const seen: FieldErrors[] = [];
    const wrapper = mountModal({ error: REFUSED } as Partial<Props>, {
      default: (props) => {
        const errors = props.fieldErrors as FieldErrors;
        seen.push(errors);
        return [
          markedField(IonInput, 'name', errors.name, { name: 'name' }),
          markedField(IonInput, 'email', errors.email, { name: 'email' }),
        ];
      },
    });
    await settle();
    byTestId('name')?.querySelector('input')?.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    return { wrapper, seen };
  }

  it('a try the page stops before sending brings back nothing already corrected', async () => {
    const { wrapper, seen } = await corrected();
    expect([seen.at(-1), notice(wrapper).exists()]).toEqual([{ email: 'Not a valid email.' }, false]);

    await click(submitButton(wrapper));

    expect(wrapper.emitted('submit')).toHaveLength(1);
    expect([seen.at(-1), notice(wrapper).exists()]).toEqual([{ email: 'Not a valid email.' }, false]);
  });

  it('while the try is on its way, what was corrected stays corrected', async () => {
    const { wrapper, seen } = await corrected();
    await click(submitButton(wrapper));
    await wrapper.setProps({ pending: true });
    await settle();
    expect([seen.at(-1), notice(wrapper).exists()]).toEqual([{ email: 'Not a valid email.' }, false]);
  });

  it('the answer of the try says it all again, even with the same words', async () => {
    const { wrapper, seen } = await corrected();
    await click(submitButton(wrapper));
    await wrapper.setProps({ pending: true });
    await settle();
    await wrapper.setProps({ pending: false });
    await settle();
    expect([seen.at(-1), notice(wrapper).exists()]).toEqual([REFUSED.fields, true]);
  });

  it('a new opening is no try: a press stopped before it, then the page loading, brings nothing back', async () => {
    const { wrapper, seen } = await corrected();
    await click(submitButton(wrapper));
    await wrapper.setProps({ open: false });
    await settle();
    await wrapper.setProps({ open: true, pending: true });
    await settle();
    await wrapper.setProps({ pending: false });
    await settle();
    expect(seen.at(-1)).toEqual({ email: 'Not a valid email.' });
  });

  it('the page loading something of its own (pending without a try) brings nothing back', async () => {
    const { wrapper, seen } = await corrected();
    await wrapper.setProps({ pending: true });
    await settle();
    await wrapper.setProps({ pending: false });
    await settle();
    expect(seen.at(-1)).toEqual({ email: 'Not a valid email.' });
  });
});
