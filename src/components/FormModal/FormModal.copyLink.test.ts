// A record opened in a window over its list has an address of its own: the window's header carries «Copy link» beside
// its close button, so the person can send it. A form that creates a record has no address yet, and no such button.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CopyLinkButton } from '../CopyLinkButton';
import { accessibleName, mountModal, settle, unmountModals } from './__tests__/form-modal';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

afterEach(unmountModals);

describe('FormModal: `copyLink`', () => {
  it('puts «Copy link» in the header, before the close button', async () => {
    const wrapper = mountModal({ copyLink: true, testid: 'role' });
    await settle();
    const header = wrapper.get('ion-header ion-buttons[slot="end"]').element;
    const buttons = [...header.querySelectorAll<HTMLElement>('ion-button')].map(accessibleName);
    expect(buttons).toEqual(['Copy link', 'Close']);
    expect(wrapper.getComponent(CopyLinkButton).attributes('data-testid')).toBe('role-copy-link');
  });

  it('without it, the header only closes', async () => {
    const wrapper = mountModal({ testid: 'role' });
    await settle();
    expect(wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
  });
});
