import { IonButton, IonCard } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type PropType, withDirectives } from 'vue';

import { type NativeAria, vNativeAria } from './native-aria';

/** An `ion-button`, or with `card` a button `ion-card`, whose ARIA state goes through the directive. */
const Probe = defineComponent({
  props: {
    state: { type: Object as PropType<NativeAria>, required: true },
    card: { type: Boolean, default: false },
  },
  setup: (props) => () =>
    withDirectives(h(props.card ? IonCard : IonButton, { button: props.card || undefined, 'data-testid': 'probe' }, () => 'Probe'), [
      [vNativeAria, props.state],
    ]),
});

function probe(state: NativeAria, options: { attached?: boolean; card?: boolean } = {}) {
  const wrapper = mount(Probe, { props: { state, card: options.card }, attachTo: options.attached === false ? undefined : document.body });
  const host = () => wrapper.get('[data-testid="probe"]').element as HTMLElement;
  const native = () => host().shadowRoot?.querySelector('button');
  return { wrapper, host, native };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('vNativeAria', () => {
  it('hands the state to the button Ionic draws inside, as Ionic does when it loads', async () => {
    const p = probe({ 'aria-expanded': 'false' });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-expanded')).toBe('false'));
    expect(p.host().hasAttribute('aria-expanded')).toBe(false);
  });

  it('keeps the inner button in step when the state changes after Ionic has loaded', async () => {
    const p = probe({ 'aria-expanded': 'false' });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-expanded')).toBe('false'));

    await p.wrapper.setProps({ state: { 'aria-expanded': 'true' } });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-expanded')).toBe('true'));
    expect(p.host().hasAttribute('aria-expanded')).toBe(false);

    await p.wrapper.setProps({ state: { 'aria-expanded': 'false' } });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-expanded')).toBe('false'));
  });

  it('takes a state that is no longer given off the inner button', async () => {
    const p = probe({ 'aria-current': 'page' });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-current')).toBe('page'));

    await p.wrapper.setProps({ state: { 'aria-current': undefined } });
    await vi.waitFor(() => expect(p.native()?.hasAttribute('aria-current')).toBe(false));
    expect(p.host().hasAttribute('aria-current')).toBe(false);

    await p.wrapper.setProps({ state: { 'aria-current': 'page' } });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-current')).toBe('page'));
    await p.wrapper.setProps({ state: {} });
    await vi.waitFor(() => expect(p.native()?.hasAttribute('aria-current')).toBe(false));
  });

  it('before Ionic loads, the state waits on the element, where Ionic picks it up', async () => {
    const p = probe({ 'aria-expanded': 'false' }, { attached: false });
    expect(p.host().getAttribute('aria-expanded')).toBe('false');
    await p.wrapper.setProps({ state: { 'aria-expanded': 'true' } });
    expect(p.host().getAttribute('aria-expanded')).toBe('true');
  });

  it('reaches the button of an Ionic card too, which only hands over its name', async () => {
    const p = probe({ 'aria-label': 'Table 4', 'aria-disabled': 'true' }, { card: true });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-disabled')).toBe('true'));
    expect(p.native()?.getAttribute('aria-label')).toBe('Table 4');

    await p.wrapper.setProps({ state: { 'aria-label': 'Table 4 · 36 min', 'aria-disabled': undefined } });
    await vi.waitFor(() => expect(p.native()?.getAttribute('aria-label')).toBe('Table 4 · 36 min'));
    expect(p.native()?.hasAttribute('aria-disabled')).toBe(false);
    expect(p.host().hasAttribute('aria-disabled')).toBe(false);
  });
});
