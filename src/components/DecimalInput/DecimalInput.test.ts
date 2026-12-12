import { flushPromises, mount } from '@vue/test-utils';
import { IonInput } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import DecimalInput from './DecimalInput.vue';

type Control = HTMLElement & { errorText?: string };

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
  return { model, input, type, leave, errorText, marked };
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
