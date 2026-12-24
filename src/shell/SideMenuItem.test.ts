import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import HubIcon from './HubIcon.vue';
import SideMenuItem from './SideMenuItem.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { template: '<div />' } }] });

/** In the document, Ionic loads the item and draws its link inside. */
function mountItem(props: { to: string; label: string; icon: string; active: boolean }, attached = true) {
  return mount(SideMenuItem, {
    props,
    attrs: { 'data-testid': 'nav-employees' },
    attachTo: attached ? document.body : undefined,
    global: { plugins: [router] },
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('SideMenuItem', () => {
  it('an entry that closes the drawer when picked and opens its screen as the root, with its icon and its label', () => {
    const wrapper = mountItem({ to: '/employees', label: 'Employees', icon: 'ion:people-outline', active: false }, false);
    expect(wrapper.get('ion-menu-toggle').element.autoHide).toBe(false);
    const item = wrapper.get<HTMLIonItemElement>('ion-menu-toggle > ion-item.nav-item');
    expect([item.attributes('routerlink'), item.element.routerDirection, item.element.detail]).toEqual([
      '/employees',
      'root',
      false,
    ]);
    expect(item.attributes('data-testid')).toBe('nav-employees');
    expect(item.getComponent(HubIcon).props('name')).toBe('ion:people-outline');
    // Stencil's slot patch hides `textContent` of ion-label under happy-dom: read its markup.
    expect(item.get('ion-label.nav-label').element.innerHTML.trim()).toBe('Employees');
    expect(item.attributes('title')).toBe('Employees');
  });

  it('marks the entry of the screen on view as the current page', async () => {
    const wrapper = mountItem({ to: '/employees', label: 'Employees', icon: 'ion:people-outline', active: true });
    const item = () => wrapper.get('ion-item.nav-item');
    expect([item().classes('selected'), item().attributes('aria-current')]).toEqual([true, 'page']);
    await wrapper.setProps({ active: false });
    expect([item().classes('selected'), item().attributes('aria-current')]).toEqual([false, undefined]);
  });

  // Ionic hands an item's name to the link it draws inside once, as it loads; folded to a rail, the name is all a
  // screen reader has of the entry.
  it('a screen reader hears its name of now on the link Ionic draws inside, also after it changes', async () => {
    const wrapper = mountItem({ to: '/employees', label: 'Empleados', icon: 'ion:people-outline', active: false });
    const item = wrapper.get('ion-item.nav-item').element;
    const heard = () => item.shadowRoot?.querySelector('.item-native')?.getAttribute('aria-label');
    await vi.waitFor(() => expect(heard()).toBe('Empleados'));

    await wrapper.setProps({ label: 'Employees' });
    await vi.waitFor(() => expect(heard()).toBe('Employees'));
    expect(item.getAttribute('title')).toBe('Employees');
  });
});
