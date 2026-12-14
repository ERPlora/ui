import { describe, expect, it } from 'vitest';

import { mountAssistant } from './__tests__/mount-assistant';
import AssistantPageContext from './AssistantPageContext.vue';

const MAIL = { icon: 'ion:mail-outline', title: 'Cena de empresa, 12 personas', subtitle: 'Lucía Ferrer' };

describe('AssistantPageContext', () => {
  it('says what is open in one line: its icon, its title and, after a dot, its subtitle', async () => {
    const m = await mountAssistant(AssistantPageContext, { locale: 'es', props: { context: MAIL } });
    const line = m.wrapper.get('[data-testid="assistant-page-context"]');
    expect(line.text()).toBe('Cena de empresa, 12 personas · Lucía Ferrer');
    expect(line.get('strong').text()).toBe('Cena de empresa, 12 personas');
    expect(line.find('ion-icon').attributes('name')).toBe('mail-outline');
  });

  it('without a subtitle, the title alone', async () => {
    const m = await mountAssistant(AssistantPageContext, { locale: 'es', props: { context: { icon: 'ion:create-outline', title: 'Correo nuevo' } } });
    expect(m.wrapper.get('[data-testid="assistant-page-context"]').text()).toBe('Correo nuevo');
  });

  it('is named for a screen reader, in the language of the screen, and its whole text is its title', async () => {
    for (const [locale, name] of [['es', 'Lo que tienes abierto'], ['en', 'What you have open']] as const) {
      const m = await mountAssistant(AssistantPageContext, { locale, props: { context: MAIL } });
      const line = m.wrapper.get('[data-testid="assistant-page-context"]');
      expect(line.attributes('role')).toBe('note');
      expect(line.attributes('aria-label')).toBe(name);
      expect(line.attributes('title')).toBe('Cena de empresa, 12 personas · Lucía Ferrer');
      m.wrapper.unmount();
    }
  });
});
