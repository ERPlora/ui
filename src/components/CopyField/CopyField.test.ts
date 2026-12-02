// A value to share (an address) as it will be pasted, with its copy button: the icon alone, named for whoever cannot
// see it. Copied, it says so to the page, which shows the toast; when the device does not let it copy (no clipboard, a
// refused permission), a line under it says to select it and copy it by hand, and the value stays there to select.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import * as components from '../index';
import CopyField from './CopyField.vue';

const URL = 'https://casa-pepe.erplora.com/p/casa-pepe/order';
const mounted: VueWrapper[] = [];

function mountField(props: Record<string, unknown> = {}, locale = 'en'): VueWrapper {
  const wrapper = mount(CopyField, {
    props: { value: URL, testid: 'pickup', ...props },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

function clipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.restoreAllMocks();
});

describe('CopyField', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.CopyField).toBe(CopyField);
  });

  it('shows the value and a copy button with no visible text, named «Copy link»', () => {
    const wrapper = mountField();
    expect(wrapper.get('[data-testid="pickup-url"]').text()).toBe(URL);
    const button = wrapper.get('[data-testid="pickup-copy"]');
    expect(button.text()).toBe('');
    expect([button.attributes('aria-label'), button.attributes('title')]).toEqual(['Copy link', 'Copy link']);
  });

  it('copies the value and tells the page what to confirm', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);
    const wrapper = mountField();
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    expect(writeText).toHaveBeenCalledWith(URL);
    expect(wrapper.emitted('copied')).toEqual([['Link copied']]);
    expect(wrapper.find('[data-testid="pickup-copy-error"]').exists()).toBe(false);
  });

  it('when the device does not let it copy, says how to do it by hand until it copies', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('denied')).mockResolvedValue(undefined);
    clipboard(writeText);
    const wrapper = mountField();
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    const error = wrapper.get('[data-testid="pickup-copy-error"]');
    expect(error.attributes('role')).toBe('alert');
    expect(error.text()).toBe('The link could not be copied: select it and copy it by hand.');
    expect(wrapper.emitted('copied')).toBeUndefined();
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-testid="pickup-copy-error"]').exists()).toBe(false);
  });

  it('without a clipboard at all, says the same', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const wrapper = mountField();
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-testid="pickup-copy-error"]').exists()).toBe(true);
  });

  it('a new value forgets the last failure', async () => {
    clipboard(vi.fn().mockRejectedValue(new Error('denied')));
    const wrapper = mountField();
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    await wrapper.setProps({ value: `${URL}/other` });
    expect(wrapper.find('[data-testid="pickup-copy-error"]').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    clipboard(vi.fn().mockRejectedValue(new Error('denied')));
    const wrapper = mountField({}, 'es');
    expect(wrapper.get('[data-testid="pickup-copy"]').attributes('aria-label')).toBe('Copiar enlace');
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    expect(wrapper.get('[data-testid="pickup-copy-error"]').text()).toBe(
      'No se pudo copiar el enlace: selecciónalo y cópialo a mano.',
    );
  });

  it('speaks Spanish when it confirms', async () => {
    clipboard(vi.fn().mockResolvedValue(undefined));
    const wrapper = mountField({}, 'es');
    await wrapper.get('[data-testid="pickup-copy"]').trigger('click');
    await settle();
    expect(wrapper.emitted('copied')).toEqual([['Enlace copiado']]);
  });
});
