import { mount } from '@vue/test-utils';
import { defineComponent, h, provide } from 'vue';
import { describe, expect, it } from 'vitest';

import HubIcon from './HubIcon.vue';
import TopbarButton from './TopbarButton.vue';
import { TOPBAR_MENU_KEY } from './topbar-menu';

const BIN = { icon: 'ion:trash-outline', label: 'Delete', 'data-testid': 'bin' };

/** The button listed in the bar «⋮» of a phone, whose menu keeps the action until it has gone. */
function inTheMenu(props: typeof BIN, onPress: () => void) {
  const waiting: Array<() => void> = [];
  const InMenu = defineComponent({
    setup() {
      provide(TOPBAR_MENU_KEY, { closeThen: (action: () => void) => waiting.push(action) });
      return () => h(TopbarButton, { ...props, onPress });
    },
  });
  return { wrapper: mount(InMenu), menuGone: () => waiting.splice(0).forEach((action) => action()) };
}

describe('TopbarButton (an action of the bar whose icon says it)', () => {
  it('in the bar is its icon alone, named by its label, which is also its title', async () => {
    const wrapper = mount(TopbarButton, { props: BIN });
    const button = wrapper.get('[data-testid="bin"]');
    expect([button.attributes('aria-label'), button.attributes('title'), button.text()]).toEqual(['Delete', 'Delete', '']);
    expect(button.getComponent(HubIcon).attributes('slot')).toBe('icon-only');
    expect(button.getComponent(HubIcon).props('name')).toBe('ion:trash-outline');
    await button.trigger('click');
    expect(wrapper.emitted('press')).toEqual([[]]);
  });

  it('listed in the bar «⋮» of a phone is a row with its icon and its label, pressed once the menu has gone', async () => {
    let pressed = 0;
    const { wrapper, menuGone } = inTheMenu(BIN, () => (pressed += 1));
    const row = wrapper.get('[data-testid="bin"]');
    expect(row.text()).toBe('Delete');
    expect(row.getComponent(HubIcon).attributes('slot')).toBe('start');
    await row.trigger('click');
    expect(pressed).toBe(0);
    menuGone();
    expect(pressed).toBe(1);
  });

  // «Make general» and «Deactivate» of a tariff: their icons do not say them alone, and they open a dialog.
  it('with `showLabel` its label shows beside its icon in the bar too, and in «⋮» it still acts once the menu has gone', async () => {
    const MAKE = { icon: 'ion:star-outline', label: 'Make general', 'data-testid': 'default', showLabel: true };
    const button = mount(TopbarButton, { props: MAKE }).get('[data-testid="default"]');
    expect([button.text(), button.getComponent(HubIcon).attributes('slot'), button.attributes('title')]).toEqual(['Make general', 'start', undefined]);
    let pressed = 0;
    const { wrapper, menuGone } = inTheMenu(MAKE as unknown as typeof BIN, () => (pressed += 1));
    const row = wrapper.get('[data-testid="default"]');
    expect([row.text(), row.getComponent(HubIcon).attributes('slot')]).toEqual(['Make general', 'start']);
    await row.trigger('click');
    menuGone();
    expect(pressed).toBe(1);
  });

  it('a toggle says whether it is on, and takes its colour', () => {
    const on = mount(TopbarButton, { props: { ...BIN, pressed: true, color: 'primary' } }).get('[data-testid="bin"]');
    // Ionic takes its colour as a property of the element, not as an attribute.
    expect([on.attributes('aria-pressed'), (on.element as HTMLElement & { color?: string }).color]).toEqual(['true', 'primary']);
    const off = mount(TopbarButton, { props: { ...BIN, pressed: false } }).get('[data-testid="bin"]');
    expect(off.attributes('aria-pressed')).toBe('false');
    // A button that is no toggle says nothing of it.
    expect(mount(TopbarButton, { props: BIN }).get('[data-testid="bin"]').attributes('aria-pressed')).toBeUndefined();
  });
});
