import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { componentCss, declaration } from '../__tests__/themeContrast';
import { mountAssistant } from './__tests__/mount-assistant';
import AssistantEmpty from './AssistantEmpty.vue';

const shortcuts = (m: Awaited<ReturnType<typeof mountAssistant>>) =>
  m.wrapper.findAll('[data-testid="assistant-shortcut"]').map((button) => button.text());

describe('AssistantEmpty', () => {
  it("without the host's words, the chat's own sentence and no shortcut", async () => {
    const m = await mountAssistant(AssistantEmpty, { locale: 'es' });
    expect(m.wrapper.get('.assistant-empty-text').text()).toBe('Pregúntame lo que quieras de tu negocio.');
    expect(shortcuts(m)).toEqual([]);
  });

  it("the host's sentence and its shortcuts, each one asked at once", async () => {
    const m = await mountAssistant(AssistantEmpty, {
      locale: 'es',
      props: { text: 'Revisa tu cuenta.', shortcuts: ['¿Qué plan tengo?', '¿Cuándo se renueva?'] },
    });
    expect(m.wrapper.get('.assistant-empty-text').text()).toBe('Revisa tu cuenta.');
    expect(shortcuts(m)).toEqual(['¿Qué plan tengo?', '¿Cuándo se renueva?']);
    await m.wrapper.findAll('[data-testid="assistant-shortcut"]')[1].trigger('click');
    expect(m.wrapper.emitted('ask')).toEqual([['¿Cuándo se renueva?']]);
  });

  it('a long word of a shortcut, or of what a card is about to change, wraps: its column never grows past the panel', () => {
    for (const [file, list] of [
      ['AssistantEmpty.vue', '.assistant-empty-shortcuts'],
      ['AssistantConfirm.vue', '.assistant-confirm-preview-lines'],
    ]) {
      expect(declaration(componentCss(join(__dirname, file)), list, 'grid-template-columns'), list).toBe('minmax(0, 1fr)');
    }
  });
});
