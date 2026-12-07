import { describe, expect, it } from 'vitest';

import { mountAssistant } from './__tests__/mount-assistant';
import AssistantWriting from './AssistantWriting.vue';

describe('AssistantWriting', () => {
  it('is the wait of an answer that has no words yet, said for who does not see it, in the language of the screen', async () => {
    const en = await mountAssistant(AssistantWriting, { locale: 'en' });
    const dots = en.wrapper.get('[data-testid="assistant-writing"]');
    expect([dots.attributes('role'), dots.attributes('aria-label'), dots.element.tagName]).toEqual(['status', 'The assistant is writing', 'SPAN']);
    expect(dots.findAll('i')).toHaveLength(3);

    const es = await mountAssistant(AssistantWriting, { locale: 'es' });
    expect(es.wrapper.get('[data-testid="assistant-writing"]').attributes('aria-label')).toBe('El asistente está escribiendo');
  });
});
