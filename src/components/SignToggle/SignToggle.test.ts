import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import SignToggle from './SignToggle.vue';

type Control = HTMLElement & { disabled?: boolean };

/** Lets Vue render and Ionic's ion-button load. */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await flushPromises();
  }
}

async function setup(props: Record<string, unknown> = {}) {
  const model = { value: (props.modelValue as string) ?? '' };
  const wrapper = mount(SignToggle, {
    props: {
      modelValue: model.value,
      label: 'Change the sign',
      testid: 'figure-sign',
      'onUpdate:modelValue': (value: string) => {
        model.value = value;
        void wrapper.setProps({ modelValue: value });
      },
      ...props,
    },
    attachTo: document.body,
  });
  await settle();
  const sign = () => document.querySelector<Control>('[data-testid="figure-sign"]');
  /** What a screen reader and a click reach: Ionic moves the host's `aria-*` onto its native button. */
  const nativeButton = () => sign()?.shadowRoot?.querySelector('button');
  async function press(): Promise<void> {
    sign()?.click();
    await settle();
  }
  async function holding(text: string): Promise<void> {
    await wrapper.setProps({ modelValue: text });
    await settle();
  }
  return { model, sign, nativeButton, press, holding };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('SignToggle', () => {
  it("turns a figure into its negative and back: a phone's decimal and number keyboards have no minus", async () => {
    const s = await setup({ modelValue: '3,7038' });
    await s.press();
    expect(s.model.value).toBe('-3,7038');
    await s.press();
    expect(s.model.value).toBe('3,7038');
  });

  it('a typed «+» becomes «-», a typographic minus goes, and an empty field gets the minus to type after', async () => {
    const s = await setup({ modelValue: '+1,00 €' });
    await s.press();
    expect(s.model.value).toBe('-1,00 €');
    await s.holding('−2');
    await s.press();
    expect(s.model.value).toBe('2');
    await s.holding('');
    await s.press();
    expect(s.model.value).toBe('-');
  });

  it('is a ± that never sends the form, named by its label and titled with it', async () => {
    const s = await setup();
    expect([s.sign()?.textContent?.trim(), s.nativeButton()?.getAttribute('type')]).toEqual(['±', 'button']);
    expect([s.nativeButton()?.getAttribute('aria-label'), s.sign()?.getAttribute('title')]).toEqual(['Change the sign', 'Change the sign']);
  });

  it('a disabled one is disabled and changes nothing', async () => {
    const s = await setup({ modelValue: '1,50', disabled: true });
    expect(s.sign()?.disabled).toBe(true);
    await s.press();
    expect(s.model.value).toBe('1,50');
  });
});
