// A set of options of which one is chosen with a tap: one named group of `ChoiceButton`s laid out in columns of the same
// width, and under it what the chosen option opens or a note.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import ChoiceButton from './ChoiceButton.vue';
import ChoiceGroup from './ChoiceGroup.vue';
import source from './ChoiceGroup.vue?raw';
import { scopedRule } from '../DataTable/__tests__/scoped-rule';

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

  it('lays its options in rows that wrap, each option at least 6.25 rem and never narrower than its longest word', () => {
    // In columns of 6.25 rem, «Transferencia» beside «A crédito» and «Efectivo» had less room than its letters.
    expect(scopedRule(source, '.choice-group__choices')).toMatch(/display: flex;\s*flex-wrap: wrap;/);
    expect(scopedRule(source, '.choice-group__choices > :slotted(*)')).toBe('flex: 1 1 6.25rem;');
  });

  it('with `slide`, keeps its options in one line that slides sideways, each as wide as its words', () => {
    // A tip's six options took two rows of a low phone's charge sheet and pushed its keypad under «Charge».
    const wrapper = mount(ChoiceGroup, { props: { label: 'Tip', slide: true }, slots: { default: options } });
    expect(wrapper.get('[role="group"]').classes()).toContain('choice-group__choices--slide');
    expect(mount(ChoiceGroup, { props: { label: 'Tip' }, slots: { default: options } }).get('[role="group"]').classes()).not.toContain(
      'choice-group__choices--slide',
    );
    expect(scopedRule(source, '.choice-group__choices--slide')).toMatch(/flex-wrap: nowrap;\s*overflow-x: auto;/);
    expect(scopedRule(source, '.choice-group__choices--slide > :slotted(*)')).toBe('flex: 0 0 auto;');
    // Where room is that low the group leaves no room of its own below: what holds it spaces what follows.
    expect(wrapper.classes()).toContain('choice-group--slide');
    expect(scopedRule(source, '.choice-group--slide')).toBe('gap: 4px;\n  margin-block-end: 0;');
  });

  it('puts what goes under the options below them, and nothing when there is none', () => {
    const bare = mount(ChoiceGroup, { props: { label: 'Tip' }, slots: { default: options } });
    expect(bare.find('.choice-group__below').exists()).toBe(false);
    const noted = mount(ChoiceGroup, { props: { label: 'Tip' }, slots: { default: options, below: () => h('span', 'For Bea') } });
    expect(noted.get('.choice-group__below').text()).toBe('For Bea');
    expect(noted.get('[role="group"]').text()).not.toContain('For Bea');
  });
});
