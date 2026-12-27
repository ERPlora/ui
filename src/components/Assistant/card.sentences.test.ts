import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { blocks, componentCss } from '../__tests__/themeContrast';
import { configure, flush, mountAssistant } from './__tests__/mount-assistant';
import { serviceCard } from './__tests__/service-card';
import AssistantConfirm from './AssistantConfirm.vue';
import { type AssistantField, type CardFormat, fieldText } from './card';
import { configureAssistant } from './config';

const sfc = (path: string): string => join(dirname(fileURLToPath(import.meta.url)), path);

const NOTES = [
  'Tomo como descuadre cualquier diferencia, en falta o en sobra.',
  'La diferencia aparece en céntimos.',
  'No he puesto fecha límite; dímelo si quieres alguna.',
];

const list = (value: unknown[]): AssistantField => ({ name: 'remarks', label: 'Notas', kind: 'list', value, named: true });
const format: CardFormat = {
  locale: 'es',
  t: (key: string, values: Record<string, unknown> = {}) =>
    key === 'assistant.card.more' ? `${values.items} y ${values.count} más` : key,
};

describe('a list of sentences', () => {
  it('goes one on each line, never with a separator after a full stop', () => {
    expect(fieldText(list(NOTES), format)).toBe(NOTES.join('\n'));
  });

  it.each(['¿Le pongo fecha?', '¡Listo!', 'Quizá falte algo…', 'La he llamado «Cierre.»'])('«%s» ends one too', (sentence) => {
    expect(fieldText(list([sentence, 'Caja, Cocina']), format)).toBe(`${sentence}\nCaja, Cocina`);
  });

  it('past four, every one on its line; how many it cannot say goes on a line of its own', () => {
    expect(fieldText(list([...NOTES, 'Cuatro.', 'Cinco.']), format)).toBe([...NOTES, 'Cuatro.', 'Cinco.'].join('\n'));
    expect(fieldText(list([...NOTES, null]), format)).toBe(`${NOTES.join('\n')}\n y 1 más`);
  });

  it('keeps names that end in an abbreviation apart', () => {
    expect(fieldText(list(['Agua 33 cl.', 'Bodegas Sur S.L.']), format)).toBe('Agua 33 cl.\nBodegas Sur S.L.');
  });
});

describe('the card of a list of sentences', () => {
  beforeEach(() => configure());
  afterEach(() => {
    configureAssistant(undefined);
    document.body.innerHTML = '';
  });

  it.each([
    ['normal', ['.assistant-confirm-text']],
    ['high', ['.ep-confirm-dialog__consequences', '.assistant-confirm-preview-lines']],
  ] as const)('a %s one paints the line breaks where it says the list', async (risk, places) => {
    const card = serviceCard([list(NOTES)], { risk, preview: [list(NOTES)] });
    await mountAssistant(AssistantConfirm, { locale: 'es', props: { card, more: false } });
    await flush();
    const css = componentCss(sfc('AssistantConfirm.vue')) + componentCss(sfc('../ConfirmDialog/ConfirmDialog.vue'));
    for (const place of places) {
      expect(document.querySelector(place)?.textContent).toContain(NOTES.join('\n'));
      expect(blocks(css, place).join(';')).toMatch(/white-space:\s*pre-line/);
    }
  });
});
