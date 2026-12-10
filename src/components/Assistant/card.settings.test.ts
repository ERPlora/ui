// A write of settings on a normal write's line: it touches no record, so nothing it sends is what it is about. A bare
// «¡Gracias por su visita!» reads as if something called so were changed; «Pie del recibo: …» says which setting.
import { describe, expect, it } from 'vitest';

import { type AssistantCard, type AssistantField, cardLine } from './card';

const opts = { locale: 'es', t: (key: string) => key };
const datum = (name: string, label: string, value: unknown, kind: AssistantField['kind'] = 'text'): AssistantField => ({ name, label, kind, value });
const card = (settings: boolean, ...fields: AssistantField[]): AssistantCard => ({
  operation: settings ? 'sale.settings.update' : 'service.service.update',
  app: settings ? 'sale' : 'service',
  app_name: settings ? 'Ventas / TPV' : 'Servicios',
  action: 'update',
  risk: 'normal',
  fields,
  count: null,
  confirm_word: '',
  blocked: false,
  settings,
});

describe('a write of settings', () => {
  it('names its first datum too: a text alone does not say which setting changes', () => {
    const footer = datum('receipt_footer', 'Pie del recibo', '¡Gracias por su visita!');
    expect(cardLine(card(true, footer), opts)).toBe('Pie del recibo: ¡Gracias por su visita!');
    expect(cardLine(card(true, footer, datum('receipt_header', 'Cabecera del recibo', 'Bar Pepe')), opts)).toBe(
      'Pie del recibo: ¡Gracias por su visita! · Cabecera del recibo: Bar Pepe',
    );
  });

  it('names a record it sends as a setting: the default tax category is not what the write is about', () => {
    const category = datum('default_tax_category_key', 'Categoría fiscal por defecto', 'Producto — general · 21 %');
    expect(cardLine(card(true, category), opts)).toBe('Categoría fiscal por defecto: Producto — general · 21 %');
  });

  it('a write over a record still says the record alone, first', () => {
    expect(cardLine(card(false, datum('service', 'Servicio', 'Mechas'), datum('extra', 'Comentario', 'Con cita')), opts)).toBe(
      'Mechas · Comentario: Con cita',
    );
  });
});
