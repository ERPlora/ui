import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, shallowRef, type VNodeChild } from 'vue';

import * as components from '../index';
import { useFormRefusal } from './formRefusal';
import type { FormModalError } from './types';

type FieldErrors = Readonly<Record<string, string>>;

const refusal = (fields: Record<string, string>): FormModalError => ({
  status: 422,
  code: 'invalid_payload',
  message: 'Check the highlighted details.',
  fields,
});

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
});

/** A page's own form: `useFormRefusal` on its `<form>`, the fields painted from what the refusal still says. */
function mountForm(
  initial: FormModalError | null,
  fields: (errors: FieldErrors) => VNodeChild[],
  opts: { formShown?: boolean; ranges?: readonly (readonly string[])[] } = {},
) {
  const error = shallowRef<FormModalError | null>(initial);
  const shown = shallowRef(opts.formShown ?? true);
  const seen: FieldErrors[] = [];
  const Page = defineComponent({
    setup() {
      const form = shallowRef<HTMLFormElement | null>(null);
      const { fieldErrors } = useFormRefusal(form, error, { ranges: opts.ranges });
      return () => {
        seen.push(fieldErrors.value);
        return shown.value ? h('form', { ref: form }, fields(fieldErrors.value)) : h('p', 'loading');
      };
    },
  });
  const wrapper = mount(Page, { attachTo: document.body });
  mounted.push(wrapper);
  return { error, shown, seen, wrapper };
}

const byTestId = (id: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`no ${id}`);
  return el;
};
const fire = async (el: Element, type = 'input'): Promise<void> => {
  el.dispatchEvent(new Event(type, { bubbles: true }));
  await nextTick();
};
/** A plain field painting its reason under itself. */
const field = (id: string, reason: string | undefined, attrs: Record<string, unknown> = {}) =>
  h('label', [h('input', { 'data-testid': id, ...attrs }), reason ? h('small', reason) : null]);

describe('useFormRefusal', () => {
  it('is in @erplora/ui/components, for the forms that are no FormModal', () => {
    expect(components.useFormRefusal).toBe(useFormRefusal);
  });

  it('takes a reason away when the field named like its key changes, and leaves the others', async () => {
    const { seen } = mountForm(refusal({ phone: 'Not a valid phone.', name: 'Too long.' }), (errors) => [
      field('name', errors.name, { name: 'name' }),
      field('phone', errors.phone, { name: 'phone' }),
    ]);
    await fire(byTestId('phone'));
    expect(seen.at(-1)).toEqual({ name: 'Too long.' });
  });

  it('a list typed in one field goes whole by its name, though two of its items were refused with the same words', async () => {
    const { seen } = mountForm(
      refusal({ 'send_to.1': 'Not a valid email.', 'send_to.2': 'Not a valid email.', name: 'Too long.' }),
      (errors) => [field('emails', errors['send_to.1'] ?? errors['send_to.2'], { name: 'send_to' }), field('name', errors.name, { name: 'name' })],
    );
    await fire(byTestId('emails'));
    expect(seen.at(-1)).toEqual({ name: 'Too long.' });
  });

  it('the items of a list with a control of their own are not taken by a change of the list (the days of a week)', async () => {
    const day = (n: number, errors: FieldErrors) => field(`day-${n}`, errors[`days.${n}`], { name: `days.${n}` });
    const { seen } = mountForm(refusal({ days: 'Add a working day.', 'days.1': 'Start before the end.', 'days.2': 'A break needs both.' }), (errors) => [
      h('fieldset', { 'data-testid': 'week', name: 'days' }, [day(1, errors), day(2, errors)]),
    ]);
    await fire(byTestId('day-2'));
    await fire(byTestId('week'));
    expect(seen.at(-1)).toEqual({ 'days.1': 'Start before the end.' });
  });

  it('hears the form once it is on screen, after the page loaded it', async () => {
    const { seen, shown } = mountForm(refusal({ phone: 'Not a valid phone.' }), (errors) => [field('phone', errors.phone, { name: 'phone' })], {
      formShown: false,
    });
    shown.value = true;
    await nextTick();
    await nextTick();
    await fire(byTestId('phone'));
    expect(seen.at(-1)).toEqual({});
  });

  it('a reason painted apart under a group of unnamed fields goes when one of them changes (the opening hours of a day)', async () => {
    const { seen } = mountForm(refusal({ intervals: 'An interval cannot start and end at the same time.', name: 'Too long.' }), (errors) => [
      field('name', errors.name, { name: 'name' }),
      h('div', { class: 'intervals' }, [
        h('div', [h('input', { 'data-testid': 'opens', type: 'time' }), h('input', { 'data-testid': 'closes', type: 'time' })]),
        errors.intervals ? h('p', errors.intervals) : null,
      ]),
    ]);
    await fire(byTestId('closes'));
    expect(seen.at(-1)).toEqual({ name: 'Too long.' });
  });

  it('a change outside the group of a reason painted apart leaves it', async () => {
    const { seen } = mountForm(refusal({ intervals: 'An interval cannot start and end at the same time.' }), (errors) => [
      h('select', { 'data-testid': 'weekday' }),
      h('div', { class: 'intervals' }, [h('input', { 'data-testid': 'opens', type: 'time' }), errors.intervals ? h('p', errors.intervals) : null]),
    ]);
    await fire(byTestId('weekday'));
    expect(seen.at(-1)).toEqual({ intervals: 'An interval cannot start and end at the same time.' });
  });

  it('a reason painted apart whose group is named goes only through that name, as before', async () => {
    const { seen } = mountForm(refusal({ tiers: 'Add a tier.' }), (errors) => [
      h('div', [
        h('fieldset', { 'data-testid': 'tiers', name: 'tiers' }, [h('input', { 'data-testid': 'tier' })]),
        h('input', { 'data-testid': 'label' }),
        errors.tiers ? h('p', errors.tiers) : null,
      ]),
    ]);
    await fire(byTestId('label'));
    expect(seen.at(-1)).toEqual({ tiers: 'Add a tier.' });
    await fire(byTestId('tiers'));
    expect(seen.at(-1)).toEqual({});
  });

  it('a box inside another: a change in the inner one takes only its own reason away', async () => {
    const { seen } = mountForm(refusal({ tiers: 'Add a tier.', price: 'Must be above 0.' }), (errors) => [
      h('div', [
        h('input', { 'data-testid': 'label' }),
        errors.tiers ? h('p', errors.tiers) : null,
        h('div', [h('input', { 'data-testid': 'price' }), errors.price ? h('p', errors.price) : null]),
      ]),
    ]);
    await fire(byTestId('price'));
    expect(seen.at(-1)).toEqual({ tiers: 'Add a tier.' });
  });

  it('two reasons painted apart with the same words are not told apart by guess', async () => {
    const { seen } = mountForm(refusal({ opens: 'Required.', closes: 'Required.' }), (errors) => [
      h('div', [h('input', { 'data-testid': 'opens' }), errors.opens ? h('p', errors.opens) : null]),
      h('div', [h('input', { 'data-testid': 'closes' }), errors.closes ? h('p', errors.closes) : null]),
    ]);
    await fire(byTestId('opens'));
    expect(seen.at(-1)).toEqual({ opens: 'Required.', closes: 'Required.' });
  });

  it('the reason of the whole form (`__all__`) goes with any change: nothing tells which one corrects it', async () => {
    const { seen } = mountForm(refusal({ __all__: 'The end cannot be before the start.' }), (errors) => [
      h('div', [h('input', { 'data-testid': 'end' }), errors.__all__ ? h('p', errors.__all__) : null]),
    ]);
    expect(seen.at(-1)).toEqual({ __all__: 'The end cannot be before the start.' });
    await fire(byTestId('end'));
    expect(seen.at(-1)).toEqual({});
  });

  it("a search in a field's own popover is no change of the form", async () => {
    const { seen } = mountForm(refusal({ phone: 'Not a valid phone.' }), (errors) => [
      field('phone', errors.phone, { name: 'phone' }),
      h('ion-popover', [h('input', { 'data-testid': 'search', name: 'phone' })]),
    ]);
    await fire(byTestId('search'));
    expect(seen.at(-1)).toEqual({ phone: 'Not a valid phone.' });
  });

  it('a text field saying on blur what it already said by typing corrects nothing', async () => {
    const { seen } = mountForm(refusal({ phone: 'Not a valid phone.' }), (errors) => [
      h('ion-input', { 'data-testid': 'phone', name: 'phone', errorText: errors.phone }),
    ]);
    await fire(byTestId('phone'), 'ionChange');
    expect(seen.at(-1)).toEqual({ phone: 'Not a valid phone.' });
  });

  it('a choice (ionChange) of a named field takes its reason away', async () => {
    const { seen } = mountForm(refusal({ kind: 'Pick a kind.' }), (errors) => [
      h('ion-select', { 'data-testid': 'kind', name: 'kind', errorText: errors.kind }),
    ]);
    await fire(byTestId('kind'), 'ionChange');
    expect(seen.at(-1)).toEqual({});
  });

  it('a new refusal says it all again', async () => {
    const { error, seen } = mountForm(refusal({ phone: 'Not a valid phone.' }), (errors) => [field('phone', errors.phone, { name: 'phone' })]);
    await fire(byTestId('phone'));
    error.value = refusal({ phone: 'That phone is taken.' });
    await nextTick();
    expect(seen.at(-1)).toEqual({ phone: 'That phone is taken.' });
  });

  it('stops listening once the page is gone', () => {
    const added = vi.spyOn(HTMLFormElement.prototype, 'addEventListener');
    const removed = vi.spyOn(HTMLFormElement.prototype, 'removeEventListener');
    const { wrapper } = mountForm(refusal({ phone: 'Not a valid phone.' }), (errors) => [field('phone', errors.phone, { name: 'phone' })]);
    const ours = added.mock.calls.filter(([type]) => type === 'input' || type === 'ionChange');
    wrapper.unmount();
    mounted.splice(mounted.indexOf(wrapper), 1);
    expect(ours.map(([type]) => type)).toEqual(expect.arrayContaining(['input', 'ionChange']));
    expect(ours.filter(([type, listener]) => !removed.mock.calls.some(([t, l]) => t === type && l === listener))).toEqual([]);
    added.mockRestore();
    removed.mockRestore();
  });
});

describe('useFormRefusal: the ends of a range', () => {
  const BELOW = 'The maximum cannot be below the minimum.';
  const range = (errors: FieldErrors) => [
    field('name', errors.name, { name: 'name' }),
    field('min', errors.min, { name: 'min' }),
    field('max', errors.max, { name: 'max' }),
  ];

  it('the reason under one end goes when the other end, which the refusal does not name, changes', async () => {
    const { seen } = mountForm(refusal({ max: BELOW, name: 'Taken.' }), range, { ranges: [['min', 'max']] });
    await fire(byTestId('min'));
    expect(seen.at(-1)).toEqual({ name: 'Taken.' });
  });

  it('either end: the reason under the minimum goes when the maximum changes', async () => {
    const { seen } = mountForm(refusal({ min: BELOW }), range, { ranges: [['min', 'max']] });
    await fire(byTestId('max'));
    expect(seen.at(-1)).toEqual({});
  });

  it('an end refused for its own reason takes only its own away, keystroke after keystroke', async () => {
    const { seen } = mountForm(refusal({ min: 'Whole numbers only.', max: 'Whole numbers only.' }), range, { ranges: [['min', 'max']] });
    await fire(byTestId('min'));
    await fire(byTestId('min'));
    expect(seen.at(-1)).toEqual({ max: 'Whole numbers only.' });
  });

  it('a field outside the range leaves its reason', async () => {
    const { seen } = mountForm(refusal({ max: BELOW, name: 'Taken.' }), range, { ranges: [['min', 'max']] });
    await fire(byTestId('name'));
    expect(seen.at(-1)).toEqual({ max: BELOW });
  });

  it('a field in two of the ranges takes the reason of the ends of both away', async () => {
    const { seen } = mountForm(refusal({ max: BELOW, name: 'Taken.' }), range, { ranges: [['min', 'max'], ['min', 'name']] });
    await fire(byTestId('min'));
    expect(seen.at(-1)).toEqual({});
  });

  it('a field outside the range that the refusal does not name leaves the reason too', async () => {
    const { seen } = mountForm(refusal({ max: BELOW }), range, { ranges: [['min', 'max']] });
    await fire(byTestId('name'));
    expect(seen.at(-1)).toEqual({ max: BELOW });
  });

  it('without the range said, the other end changing leaves the reason (two fields are not tied by guess)', async () => {
    const { seen } = mountForm(refusal({ max: BELOW }), range);
    await fire(byTestId('min'));
    expect(seen.at(-1)).toEqual({ max: BELOW });
  });
});
