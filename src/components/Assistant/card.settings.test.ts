// A write of settings on a normal write's line: it touches no record, so nothing it sends is what it is about. A bare
// «¡Gracias por su visita!» reads as if something called so were changed; «Pie del recibo: …» says which setting.
import { describe, expect, it } from 'vitest';

import { type AssistantField, cardLine } from './card';
import { datum, KEYS, writeCard } from './__tests__/write-card';

const settings = (...fields: AssistantField[]) => cardLine(writeCard('sale.settings.update', 'Ventas / TPV', fields, { settings: true }), KEYS);
const service = (...fields: AssistantField[]) => cardLine(writeCard('service.service.update', 'Servicios', fields), KEYS);

describe('a write of settings', () => {
  it('names its first datum too: a text alone does not say which setting changes', () => {
    const footer = datum('receipt_footer', 'Pie del recibo', '¡Gracias por su visita!');
    expect(settings(footer)).toBe('Pie del recibo: ¡Gracias por su visita!');
    expect(settings(footer, datum('receipt_header', 'Cabecera del recibo', 'Bar Pepe'))).toBe(
      'Pie del recibo: ¡Gracias por su visita! · Cabecera del recibo: Bar Pepe',
    );
  });

  it('names a record it sends as a setting: the default tax category is not what the write is about', () => {
    const category = datum('default_tax_category_key', 'Categoría fiscal por defecto', 'Producto — general · 21 %');
    expect(settings(category)).toBe('Categoría fiscal por defecto: Producto — general · 21 %');
  });

  it('a write over a record still says the record alone, first', () => {
    expect(service(datum('service', 'Servicio', 'Mechas'), datum('extra', 'Comentario', 'Con cita'))).toBe('Mechas · Comentario: Con cita');
  });
});
