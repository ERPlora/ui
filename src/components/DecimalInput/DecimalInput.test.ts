import { flushPromises, mount } from '@vue/test-utils';
import { IonInput } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import DecimalInput from './DecimalInput.vue';

type Control = HTMLElement & { errorText?: string; disabled?: boolean };

/** Lets Vue render and Ionic's ion-input load. */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await flushPromises();
  }
}

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', attrs: Record<string, unknown> = {}) {
  const model = { value: (props.modelValue as string) ?? '' };
  const wrapper = mount(DecimalInput, {
    props: {
      modelValue: model.value,
      label: '%',
      testid: 'rate',
      'onUpdate:modelValue': (value: string) => {
        model.value = value;
        void wrapper.setProps({ modelValue: value });
      },
      ...props,
    },
    attrs,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  await settle();
  const input = () => wrapper.findComponent(IonInput);
  async function type(value: string) {
    await input().setValue(value);
    await settle();
  }
  async function leave() {
    input().element.dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
  }
  // Ionic's property holds '' once Vue clears it: no message either way.
  const errorText = () => (input().element as Control).errorText || undefined;
  const marked = () => ['ion-invalid', 'ion-touched'].every((name) => input().classes().includes(name));
  const sign = () => document.querySelector<Control>('[data-testid="rate-sign"]');
  async function press() {
    sign()?.click();
    await settle();
  }
  return { model, input, type, leave, errorText, marked, sign, press };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('DecimalInput: what it paints', () => {
  it('is an outlined md text field with the decimal keyboard, its label and its test id, never a number field', async () => {
    const s = await setup();
    const input = s.input();
    expect([input.props('label'), input.props('fill'), input.attributes('mode'), input.props('inputmode'), input.props('type')]).toEqual([
      '%',
      'outline',
      'md',
      'decimal',
      'text',
    ]);
    expect([input.props('labelPlacement'), input.attributes('data-testid')]).toEqual(['floating', 'rate']);
    expect([s.errorText(), s.marked()]).toEqual([undefined, false]);
  });

  it('carries its helper text, its disabled state and what the page sets on it (its name)', async () => {
    const s = await setup({ helperText: 'Up to 100', disabled: true }, 'en', { name: 'rate_pct' });
    expect([s.input().props('helperText'), s.input().props('disabled'), s.input().props('name')]).toEqual(['Up to 100', true, 'rate_pct']);
  });

  it('says the server’s message for the field and marks it', async () => {
    const s = await setup({ errorText: 'Ensure this value is less than or equal to 100.' });
    expect([s.errorText(), s.marked()]).toEqual(['Ensure this value is less than or equal to 100.', true]);
  });
});

describe('DecimalInput: without a label', () => {
  it('paints no label of its own, and takes its name from the page (a row that says its name beside the box)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = await setup({ label: undefined }, 'en', { 'aria-label': 'Largest discount (%)' });
    expect(warn.mock.calls.flat().join(' '), 'a field without a label is a field the page may write').not.toContain('Invalid prop');
    warn.mockRestore();
    const host = s.input().element;
    // Ionic hands a host's aria-label over to its native input once it loads.
    const named = host.getAttribute('aria-label') ?? host.querySelector('input')?.getAttribute('aria-label');
    expect([typeof s.input().props('label'), host.querySelector('label')?.textContent?.trim() || '', named]).toEqual(['symbol', '', 'Largest discount (%)']);
  });
});

describe('DecimalInput: inside a field of the page', () => {
  it('without its own test id, takes the one the page sets on it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = await setup({ testid: undefined }, 'en', { 'data-testid': 'reservation-form-party_size' });
    expect(warn.mock.calls.flat().join(' ')).not.toContain('Invalid prop');
    warn.mockRestore();
    expect(s.input().attributes('data-testid')).toBe('reservation-form-party_size');
  });
});

describe('DecimalInput: what is typed', () => {
  it('hands the page the comma a person types in Spanish, never a figure ten times larger', async () => {
    const s = await setup({}, 'es');
    await s.type('5,2');
    expect(s.model.value).toBe('5,2');
    await s.leave();
    expect(s.model.value).toBe('5,2');
  });

  it('rewrites a figure in the page’s decimal mark on leaving, without the zeros it does not need', async () => {
    const es = await setup({}, 'es');
    await es.type('7.50');
    await es.leave();
    expect(es.model.value).toBe('7,5');
    document.body.replaceChildren();
    const en = await setup({}, 'en');
    await en.type('7,5');
    await en.leave();
    expect(en.model.value).toBe('7.5');
  });

  it('leaves what is no figure, and an empty field, as they are', async () => {
    const s = await setup({}, 'es');
    await s.type('5,2,3');
    await s.leave();
    expect(s.model.value).toBe('5,2,3');
    await s.type('');
    await s.leave();
    expect(s.model.value).toBe('');
  });
});

describe('DecimalInput: `whole`, a whole number (minutes, places, an order)', () => {
  it('is a text field with the number keyboard, never a number field', async () => {
    const s = await setup({ whole: true });
    expect([s.input().props('type'), s.input().props('inputmode')]).toEqual(['text', 'numeric']);
  });

  it('keeps a figure with decimals as typed, for the server to refuse under the field, never another number', async () => {
    const s = await setup({ whole: true }, 'es');
    await s.type('1,5');
    await s.leave();
    expect(s.model.value).toBe('1,5');
    await s.type('2.5');
    await s.leave();
    expect(s.model.value).toBe('2.5');
  });
});

describe('DecimalInput: `thousands`, a figure that can be large (a surface, a stock)', () => {
  it('reads the thousands on leaving, and writes the figure ungrouped', async () => {
    const s = await setup({ thousands: true }, 'es');
    await s.type('1.250,75');
    await s.leave();
    expect([s.model.value, s.errorText()]).toEqual(['1250,75', undefined]);
  });

  it('leaves a figure that reads two ways as typed and says both under the field, until it reads one', async () => {
    const s = await setup({ thousands: true }, 'es');
    await s.type('1.250');
    expect(s.errorText()).toBeUndefined();
    await s.leave();
    expect([s.model.value, s.marked()]).toEqual(['1.250', true]);
    expect(s.errorText()).toBe('Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.');
    await s.type('1250');
    expect(s.errorText()).toBeUndefined();
  });

  it('says it in the page’s language and marks, without leaving the field once a save was tried', async () => {
    const s = await setup({ thousands: true, showError: true, modelValue: '1,250' }, 'en');
    expect(s.errorText()).toBe('This figure can be read in two ways: “1,250” could be 1250 or 1.25. Write one of the two so there is no doubt.');
  });

  it('the page’s message for the field wins, and what is no figure is the page’s to say', async () => {
    const refused = await setup({ thousands: true, showError: true, modelValue: '1.250', errorText: 'Refused.' }, 'es');
    expect(refused.errorText()).toBe('Refused.');
    document.body.replaceChildren();
    const none = await setup({ thousands: true, showError: true, modelValue: 'tres' }, 'es');
    await none.leave();
    expect([none.model.value, none.errorText()]).toEqual(['tres', undefined]);
  });

  it('without it, a single mark is always the decimal one', async () => {
    const s = await setup({ showError: true }, 'es');
    await s.type('1.250');
    expect(s.errorText()).toBeUndefined();
    await s.leave();
    expect([s.model.value, s.errorText()]).toEqual(['1,25', undefined]);
  });
});

describe('DecimalInput: `signed`, a figure that can be negative (a coordinate)', () => {
  it('has no ± button unless it is signed', async () => {
    const s = await setup();
    expect(s.sign()).toBeNull();
  });

  it("a ± button at the end of the field changes the sign: an iPhone's decimal keyboard has no minus (the longitude of Madrid)", async () => {
    const s = await setup({ signed: true, modelValue: '3,7038' }, 'es');
    expect([s.sign()?.getAttribute('slot'), s.sign()?.getAttribute('title')]).toEqual(['end', 'Cambiar el signo']);
    await s.press();
    expect(s.model.value).toBe('-3,7038');
    await s.leave();
    expect(s.model.value).toBe('-3,7038');
    await s.press();
    expect(s.model.value).toBe('3,7038');
  });

  it('…also with the number keyboard of a whole number, which has no minus either', async () => {
    const s = await setup({ signed: true, whole: true, modelValue: '5' }, 'en');
    expect(s.sign()?.getAttribute('title')).toBe('Change the sign');
    await s.press();
    expect(s.model.value).toBe('-5');
  });

  it('a disabled field disables its ± button, which changes nothing', async () => {
    const s = await setup({ signed: true, disabled: true, modelValue: '3,7038' });
    expect(s.sign()?.disabled).toBe(true);
    await s.press();
    expect(s.model.value).toBe('3,7038');
  });
});
