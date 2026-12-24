// A choice of a few options (a length, a free time, a tip): a big button that says whether it is the one chosen, never
// sends a form, and can carry a mark (a time inside the minimum notice).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { scopedRule } from '../DataTable/__tests__/scoped-rule';
import ChoiceButton from './ChoiceButton.vue';
import source from './ChoiceButton.vue?raw';

function setup(props: Record<string, unknown>) {
  return { wrapper: mount(ChoiceButton, { props: props as { pressed: boolean }, slots: { default: '30' } }) };
}

describe('ChoiceButton', () => {
  it('is a plain button that says whether it is pressed, with its words', async () => {
    const s = setup({ pressed: true });
    const button = s.wrapper.get('button');
    expect([button.attributes('type'), button.attributes('aria-pressed'), button.text()]).toEqual(['button', 'true', '30']);
    await s.wrapper.setProps({ pressed: false });
    expect(button.attributes('aria-pressed')).toBe('false');
  });

  it('carries its mark and what the page gives it, and a click reaches the page', async () => {
    let clicks = 0;
    const s = setup({ pressed: false, marked: true, 'data-testid': 'x', onClick: () => (clicks += 1) });
    const button = s.wrapper.get('button');
    expect(button.classes()).toContain('choice-button--marked');
    expect(button.attributes('data-testid')).toBe('x');
    await button.trigger('click');
    expect(clicks).toBe(1);
  });

  it('keeps each word whole, never broken at a letter nor at a syllable: its group gives it the room of its longest word', () => {
    // «Transferencia» in three columns on a phone read «Transferenci / a»: `hyphens: auto` breaks a word at a syllable
    // only where the browser has the dictionary of the page's language, and Chrome without it breaks it at any letter.
    const rule = scopedRule(source, '.choice-button') ?? '';
    expect(rule).toContain('overflow-wrap: normal;');
    expect(rule).toContain('word-break: normal;');
    expect(rule).not.toMatch(/hyphens|min-width/);
  });

  it('tells the form around it that something changed, as a typed field does', async () => {
    const heard: string[] = [];
    const Form = defineComponent({
      setup: () => () => h('form', { onInput: () => heard.push('input') }, [h(ChoiceButton, { pressed: false, onClick: () => heard.push('chosen') }, () => '30')]),
    });
    await mount(Form).get('button').trigger('click');
    expect(heard).toContain('input');
    expect(heard).toHaveLength(2);
  });
});
