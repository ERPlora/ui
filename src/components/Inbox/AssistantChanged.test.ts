import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AssistantChanged from './AssistantChanged.vue';

const shown = (text: string, changed: { start: number; end: number } | null) => mount(AssistantChanged, { props: { text, changed, testid: 'box' } });
const layer = '[data-testid="box-changed"]';

afterEach(() => vi.restoreAllMocks());

describe('AssistantChanged', () => {
  it('marks the part just changed over the whole text, unheard', () => {
    const wrapper = shown('Hola Lucía, el jueves a las 10.', { start: 12, end: 30 });
    expect(wrapper.get(layer).attributes('aria-hidden')).toBe('true');
    expect(wrapper.get(layer).text()).toBe('Hola Lucía, el jueves a las 10.');
    expect(wrapper.get('mark').text()).toBe('el jueves a las 10');
  });

  it('shows nothing without a change, or with one that is no part of the text', () => {
    expect(shown('Hola', null).find(layer).exists()).toBe(false);
    expect(shown('Hola', { start: 2, end: 9 }).find(layer).exists()).toBe(false);
    expect(shown('Hola', { start: 2, end: 2 }).find(layer).exists()).toBe(false);
  });

  it('brings the change into sight in a box that scrolls, also the next one', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(160);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20);
    const wrapper = shown('Hola Lucía', { start: 5, end: 10 });
    expect(wrapper.get(layer).element.scrollTop).toBe(160);
    await wrapper.setProps({ text: 'Hola Marta', changed: { start: 5, end: 10 } });
    expect(wrapper.get(layer).element.scrollTop).toBe(160);
  });
});
