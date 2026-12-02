// A set of options of which one is chosen with a tap: one named group of `ChoiceButton`s laid out in columns of the same
// width, and under it what the chosen option opens or a note.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import ChoiceButton from './ChoiceButton.vue';
import ChoiceGroup from './ChoiceGroup.vue';

const options = () => ['No tip', '5 %', 'Other amount'].map((text, i) => h(ChoiceButton, { pressed: i === 1 }, () => text));

describe('ChoiceGroup', () => {
  it('is one group named for a screen reader, with its options in columns', () => {
    const wrapper = mount(ChoiceGroup, { props: { label: 'Tip' }, slots: { default: options } });
    const group = wrapper.get('[role="group"]');
    expect(group.attributes('aria-label')).toBe('Tip');
    expect(group.classes()).toContain('choice-group__choices');
    expect(group.findAll('button').map((b) => [b.text(), b.attributes('aria-pressed')])).toEqual([
      ['No tip', 'false'],
      ['5 %', 'true'],
      ['Other amount', 'false'],
    ]);
  });

  it('puts what goes under the options below them, and nothing when there is none', () => {
    const bare = mount(ChoiceGroup, { props: { label: 'Tip' }, slots: { default: options } });
    expect(bare.find('.choice-group__below').exists()).toBe(false);
    const noted = mount(ChoiceGroup, { props: { label: 'Tip' }, slots: { default: options, below: () => h('span', 'For Bea') } });
    expect(noted.get('.choice-group__below').text()).toBe('For Bea');
    expect(noted.get('[role="group"]').text()).not.toContain('For Bea');
  });
});
