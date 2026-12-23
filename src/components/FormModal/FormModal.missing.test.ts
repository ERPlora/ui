import { IonInput } from '@ionic/vue';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { answered, byTestId, click, disabled, key, markedField, mountModal, settle, submitButton, unmountModals, type Props } from './__tests__/form-modal';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

afterEach(unmountModals);

const FILL_IN = 'Fill in this field.';
type FieldErrors = Readonly<Record<string, string>>;

/** A window with a name and a time, each marked with what the slot says of it. */
function mountForm(props: Partial<Props>, locale = 'en'): VueWrapper {
  return mountModal(
    props,
    {
      default: ({ fieldErrors }) => {
        const errors = fieldErrors as FieldErrors;
        return ['name', 'time'].map((name) => markedField(IonInput, name, errors[name], { name }));
      },
    },
    locale,
  );
}
const saidUnder = (id: string): unknown => (byTestId(id) as (HTMLElement & { errorText?: unknown }) | null)?.errorText || undefined;
const notice = (w: VueWrapper) => w.find('.ep-form-modal__error');
const press = async (w: VueWrapper): Promise<void> => {
  await settle();
  await click(submitButton(w));
};
async function type(id: string): Promise<void> {
  byTestId(id)!.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
}

describe('FormModal: Save with a field still missing', () => {
  it('stays on, sends nothing and marks every field that is missing, with nothing on top', async () => {
    const wrapper = mountForm({ missing: { name: '', time: '' } });
    await settle();
    expect(disabled(submitButton(wrapper))).toBe(false);
    expect(saidUnder('time')).toBeUndefined();

    await press(wrapper);

    expect(wrapper.emitted('submit')).toBeUndefined();
    expect([saidUnder('name'), saidUnder('time')]).toEqual([FILL_IN, FILL_IN]);
    expect(notice(wrapper).exists()).toBe(false);
  });

  it('says it in the language of the page, or in the words the page gives', async () => {
    const wrapper = mountForm({ missing: { name: '' } }, 'es');
    await press(wrapper);
    expect(saidUnder('name')).toBe('Rellena este campo.');

    await wrapper.setProps({ missing: { time: 'Elige a qué hora.' } });
    await press(wrapper);
    expect([saidUnder('name'), saidUnder('time')]).toEqual([undefined, 'Elige a qué hora.']);
  });

  it('Enter answers the same as Save', async () => {
    const wrapper = mountForm({ missing: { time: '' } });
    await settle();
    await key(byTestId('name')!.querySelector('input')!, 'Enter');
    expect(wrapper.emitted('submit')).toBeUndefined();
    expect(saidUnder('time')).toBe(FILL_IN);
  });

  it('brings the first one into view', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const wrapper = mountForm({ missing: { time: '' } });
    await press(wrapper);
    expect(scrolled.mock.contexts).toContain(byTestId('time'));
    scrolled.mockRestore();
  });

  it('takes the mark off as soon as the field is typed in, and puts it back on the next press', async () => {
    const wrapper = mountForm({ missing: { name: '', time: '' } });
    await press(wrapper);

    await type('name');
    expect([saidUnder('name'), saidUnder('time')]).toEqual([undefined, FILL_IN]);

    await press(wrapper);
    expect([saidUnder('name'), saidUnder('time')]).toEqual([FILL_IN, FILL_IN]);
  });

  it('takes the mark off a field the page fills in by itself', async () => {
    const wrapper = mountForm({ missing: { name: '', time: '' } });
    await press(wrapper);
    await wrapper.setProps({ missing: { time: '' } });
    await settle();
    expect([saidUnder('name'), saidUnder('time')]).toEqual([undefined, FILL_IN]);
  });

  it('sends once nothing is missing, and what the server refuses then is said as ever', async () => {
    const wrapper = mountForm({ missing: { time: '' } });
    await press(wrapper);
    await wrapper.setProps({ missing: {} });
    await press(wrapper);
    expect(wrapper.emitted('submit')).toHaveLength(1);

    await wrapper.setProps({ error: { message: 'That day is closed.', fields: { time: 'Closed at that time.' } } });
    await answered(wrapper);
    expect(saidUnder('time')).toBe('Closed at that time.');
    expect(notice(wrapper).text()).toBe('That day is closed.');
  });

  it('opens again with nothing marked', async () => {
    const wrapper = mountForm({ missing: { time: '' } });
    await press(wrapper);
    await wrapper.setProps({ open: false });
    await wrapper.setProps({ open: true });
    await settle();
    expect(saidUnder('time')).toBeUndefined();
  });

  it('says on top, in the page’s words, what no field of the window can say', async () => {
    const wrapper = mountForm({ missing: { lines: 'Add at least one dish.' } });
    await press(wrapper);
    expect(notice(wrapper).text()).toBe('Add at least one dish.');
  });
});
