import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FloorPartyChoice from './FloorPartyChoice.vue';
import { FLOOR_WALK_IN, type FloorParty } from './model';

const PARTIES: FloorParty[] = [
  { id: 'r1', text: 'Ana · 19:00 · 2 pax' },
  { id: 'r2', text: 'Bea · 21:00 · 4 pax' },
];

function choice(props: Record<string, unknown> = {}) {
  const wrapper = mount(FloorPartyChoice, {
    props: { question: 'Whose party is it?', parties: PARTIES, walkIn: 'No reservation', testid: 'party', ...props },
    attachTo: document.body,
  });
  const button = (key: string) => wrapper.find(`[data-testid="party-${key}"]`);
  return { wrapper, button };
}

describe('FloorPartyChoice', () => {
  it('asks the question and offers one button per reservation, earliest first, and one with no reservation last', () => {
    const c = choice();
    expect(c.wrapper.find('[data-testid="party-question"]').text()).toBe('Whose party is it?');
    expect(c.wrapper.findAll('ion-button').map((button) => button.text())).toEqual([
      'Ana · 19:00 · 2 pax',
      'Bea · 21:00 · 4 pax',
      'No reservation',
    ]);
    expect(c.button(FLOOR_WALK_IN).text()).toBe('No reservation');
    c.wrapper.unmount();
  });

  it('is a group named by its question for a screen reader', () => {
    const c = choice();
    const group = c.wrapper.find('[role="group"]');
    const question = c.wrapper.find('[data-testid="party-question"]');
    expect(question.attributes('id')).toBeTruthy();
    expect(group.attributes('aria-labelledby')).toBe(question.attributes('id'));
    c.wrapper.unmount();
  });

  it('tells the page the reservation picked, or that the party has none', async () => {
    const c = choice();
    await c.button('r2').trigger('click');
    await c.button(FLOOR_WALK_IN).trigger('click');
    await flushPromises();
    expect(c.wrapper.emitted('pick')).toEqual([['r2'], [FLOOR_WALK_IN]]);
    c.wrapper.unmount();
  });

  it('while the seat it asked for goes, every choice is off and the one picked spins', () => {
    const c = choice({ pending: 'r2' });
    const disabled = (key: string) => (c.button(key).element as HTMLElement & { disabled?: boolean }).disabled;
    expect([disabled('r1'), disabled('r2'), disabled(FLOOR_WALK_IN)]).toEqual([true, true, true]);
    expect(c.button('r2').find('ion-spinner').exists()).toBe(true);
    expect(c.button('r1').find('ion-spinner').exists()).toBe(false);
    c.wrapper.unmount();
  });

  it('with nothing going, every choice can be tapped and none spins', () => {
    const c = choice();
    const disabled = (key: string) => (c.button(key).element as HTMLElement & { disabled?: boolean }).disabled;
    expect([disabled('r1'), disabled('r2'), disabled(FLOOR_WALK_IN)]).toEqual([false, false, false]);
    expect(c.wrapper.find('ion-spinner').exists()).toBe(false);
    c.wrapper.unmount();
  });
});
