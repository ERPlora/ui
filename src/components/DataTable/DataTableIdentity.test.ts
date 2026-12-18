import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import UserAvatar from '../UserAvatar/UserAvatar.vue';
import DataTableIdentity from './DataTableIdentity.vue';
import identitySource from './DataTableIdentity.vue?raw';
import { scopedRule } from './__tests__/scoped-rule';

describe('DataTableIdentity', () => {
  it('paints the tiled icon, name and second line with the existing HubIcon', () => {
    const wrapper = mount(DataTableIdentity, {
      props: { icon: 'ion:cube-outline', title: 'Invoicing', subtitle: 'Free', testid: 'apps-plan' },
    });
    expect(wrapper.find('.data-table__identity-icon').classes()).toContain('ep-icon-tile');
    expect(wrapper.findComponent(HubIcon).props('name')).toBe('ion:cube-outline');
    expect(wrapper.find('.data-table__identity-title').text()).toBe('Invoicing');
    expect(wrapper.find('.data-table__identity-subtitle').text()).toBe('Free');
    expect(wrapper.find('[data-testid="apps-plan"]').text()).toBe('Free');
  });

  it('omits an empty second line and lets the name wrap without clipping', () => {
    const wrapper = mount(DataTableIdentity, { props: { title: 'A longer name' } });
    expect(wrapper.find('.data-table__identity-subtitle').exists()).toBe(false);
    expect(wrapper.find('.data-table__identity-title').text()).toBe('A longer name');
  });

  it('breaks a word of the name at a syllable, with a hyphen, only while the table says one does not fit', () => {
    expect(scopedRule(identitySource, ':global(.data-table--name-hyphens .data-table__identity-title)')).toBe('hyphens: auto;');
    expect(scopedRule(identitySource, '.data-table__identity-title')).not.toContain('hyphens');
  });

  it('paints an optional square image without repeating the adjacent name for assistive tech', () => {
    const wrapper = mount(DataTableIdentity, { props: { title: 'Coffee', image: '/coffee.webp', icon: 'ion:cube-outline' } });
    const image = wrapper.find('img.data-table__identity-icon');
    expect(image.attributes()).toMatchObject({ src: '/coffee.webp', alt: '' });
    expect(image.attributes(), 'a long list loads and decodes each thumbnail as it comes into view').toMatchObject({ loading: 'lazy', decoding: 'async' });
    expect(image.classes()).toContain('data-table__identity-image');
    expect(identitySource).toMatch(/\.data-table__identity-image \{[^}]*object-fit: cover/);
    expect(wrapper.findComponent(HubIcon).exists()).toBe(false);
  });

  it('falls back to the icon tile when the image does not load, and tries again with another image', async () => {
    const wrapper = mount(DataTableIdentity, { props: { title: 'Coffee', image: '/gone.webp', icon: 'ion:cube-outline' } });
    await wrapper.find('img').trigger('error');
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('.data-table__identity-icon').classes()).toContain('ep-icon-tile');
    expect(wrapper.findComponent(HubIcon).props('name')).toBe('ion:cube-outline');
    await wrapper.setProps({ image: '/coffee.webp' });
    expect(wrapper.find('img').attributes('src')).toBe('/coffee.webp');
  });

  it('a person has their avatar in place of the tile: the initials of their name, or their photo', async () => {
    const wrapper = mount(DataTableIdentity, { props: { title: 'Ana Gil', subtitle: 'You', person: true } });
    const avatar = wrapper.findComponent(UserAvatar);
    expect(avatar.props()).toMatchObject({ name: 'Ana Gil', decorative: true });
    expect(avatar.text()).toBe('AG');
    expect(wrapper.find('.data-table__identity-icon').exists()).toBe(false);
    expect(wrapper.find('.data-table__identity-subtitle').text()).toBe('You');
    await wrapper.setProps({ image: '/ana.webp' });
    expect(avatar.props('src')).toBe('/ana.webp');
  });

  it('keeps the same tile with a baked image icon when neither image nor own icon exists', () => {
    const wrapper = mount(DataTableIdentity, { props: { title: 'Service' } });
    const tile = wrapper.find('.data-table__identity-icon');
    expect(tile.classes()).toContain('ep-icon-tile');
    expect(wrapper.findComponent(HubIcon).props('name')).toBe('ion:image-outline');
  });
});
