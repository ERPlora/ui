import { IonInput } from '@ionic/vue';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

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

// A window that says what its lines still need under them, apart from any field («Add at least one dish.»), painted
// from the start or only once pressed: at the end of a long window, the press has to land on it.
describe('FormModal: Save with something missing that the page says itself', () => {
  const LINES = 'Add at least one dish.';
  function mountLines(phrase: (said: string | undefined) => unknown): VueWrapper {
    return mountModal(
      { missing: { lines: LINES } },
      { default: ({ fieldErrors }) => [markedField(IonInput, 'name', (fieldErrors as FieldErrors).name, { name: 'name' }), phrase((fieldErrors as FieldErrors).lines)] },
    );
  }
  const scrolledBy = async (wrapper: VueWrapper): Promise<unknown[]> => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    await press(wrapper);
    const contexts = [...scrolled.mock.contexts];
    scrolled.mockRestore();
    return contexts;
  };

  it('brings its phrase into view, though it says it from the start, and on every press', async () => {
    const wrapper = mountLines((said) => h('p', { 'data-testid': 'lines' }, said || LINES));
    expect(new Set(await scrolledBy(wrapper))).toEqual(new Set([byTestId('lines')]));
    expect(new Set(await scrolledBy(wrapper))).toEqual(new Set([byTestId('lines')]));
    expect(notice(wrapper).exists()).toBe(false);
  });

  it('brings into view a phrase it marks with data-missing, in words of its own', async () => {
    const wrapper = mountLines(() => h('p', { 'data-testid': 'lines', 'data-missing': '' }, 'Choose a dish first.'));
    expect(await scrolledBy(wrapper)).toContain(byTestId('lines'));
  });
});
