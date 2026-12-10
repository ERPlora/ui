// «Copy link» of a record, in its page's bar or its window's header: the link icon alone, named for whoever cannot see
// it, that copies the address on view (the record's, with the list's state when it is a window over the list) and says
// so with a toast; when the device does not let it copy, the toast says that instead. In the bar «⋮» of a narrow page
// it is a row with its icon and its text, as every option of a menu.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import { createShellI18n } from '../../shell/i18n';
import { toastError, toastSuccess } from '../../shell/toast';
import { TOPBAR_MENU_KEY } from '../../shell/topbar-menu';
import * as components from '../index';
import CopyLinkButton from './CopyLinkButton.vue';

vi.mock('../../shell/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shell/toast')>()),
  toastError: vi.fn(() => 'toast-id'),
  toastSuccess: vi.fn(() => 'toast-id'),
}));

const mounted: VueWrapper[] = [];

function mountButton(locale = 'en', provide: Record<symbol, unknown> = {}): VueWrapper {
  const wrapper = mount(CopyLinkButton, {
    attrs: { 'data-testid': 'record-copy-link' },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })], provide },
  });
  mounted.push(wrapper);
  return wrapper;
}

function clipboard(writeText: ((text: string) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, 'clipboard', { value: writeText ? { writeText } : undefined, configurable: true });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const press = async (wrapper: VueWrapper) => {
  await wrapper.get('[data-testid="record-copy-link"]').trigger('click');
  await settle();
};

beforeEach(() => {
  window.history.replaceState(null, '', '/staff/roles?search=chef&open=0193&modal=record');
  vi.mocked(toastSuccess).mockClear();
  vi.mocked(toastError).mockClear();
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('CopyLinkButton', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.CopyLinkButton).toBe(CopyLinkButton);
  });

  it('is the link icon alone, named «Copy link» for the ear and the pointer', () => {
    const button = mountButton().get('[data-testid="record-copy-link"]');
    expect(button.text()).toBe('');
    expect([button.attributes('aria-label'), button.attributes('title')]).toEqual(['Copy link', 'Copy link']);
    expect(button.getComponent(HubIcon).props('name')).toBe('ion:link-outline');
  });

  it('says it in Spanish', () => {
    const button = mountButton('es').get('[data-testid="record-copy-link"]');
    expect([button.attributes('aria-label'), button.attributes('title')]).toEqual(['Copiar enlace', 'Copiar enlace']);
  });

  it('copies the whole address on view and confirms it with a toast', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);
    await press(mountButton('es'));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/staff/roles?search=chef&open=0193&modal=record`);
    expect(toastSuccess).toHaveBeenCalledWith('Enlace copiado');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('when the device refuses to copy, the toast says so', async () => {
    clipboard(vi.fn().mockRejectedValue(new Error('denied')));
    await press(mountButton());
    expect(toastError).toHaveBeenCalledWith('The link could not be copied.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('without a clipboard at all, says the same', async () => {
    clipboard(undefined);
    await press(mountButton('es'));
    expect(toastError).toHaveBeenCalledWith('No se pudo copiar el enlace.');
  });

  it('in the bar «⋮» of a narrow page it is a row with its icon and its text, and copies once the menu has gone', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);
    const closeThen = vi.fn((action: () => void) => action());
    const wrapper = mountButton('en', { [TOPBAR_MENU_KEY]: { closeThen } });
    expect(wrapper.get('[data-testid="record-copy-link"]').text()).toBe('Copy link');
    await press(wrapper);
    expect(closeThen).toHaveBeenCalledOnce();
    expect(writeText).toHaveBeenCalledOnce();
  });
});
