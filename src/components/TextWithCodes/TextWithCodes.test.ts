import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import * as components from '..';
import TextWithCodes from './TextWithCodes.vue';

const drawn = (text: string) => mount({ render: () => h('span', { class: 'title' }, [h(TextWithCodes, { text })]) }).get('.title');

describe('TextWithCodes: a text with its codes whole', () => {
  it('reads as it was given, a number joined by a hyphen in a piece of its own', () => {
    const title = drawn('¿Marcar F2026-000001 como pagada?');
    expect(title.element.textContent).toBe('¿Marcar F2026-000001 como pagada?');
    expect(title.findAll('.ep-text-whole').map((piece) => piece.text())).toEqual(['F2026-000001']);
  });

  it('leaves the words alone when there is no such number', () => {
    const title = drawn('Editar María Fernández-Villaverde');
    expect(title.element.textContent).toBe('Editar María Fernández-Villaverde');
    expect(title.findAll('.ep-text-whole')).toHaveLength(0);
  });

  it('is exported for the apps', () => {
    expect(components.TextWithCodes).toBe(TextWithCodes);
  });
});
