import { describe, expect, it } from 'vitest';

import { type AssistantCard, type AssistantField, cardLine, fieldLabelKey, fieldLines, fieldText, typedMatches } from './card';
import { serviceCard } from './__tests__/service-card';
import { assistantMessages } from './messages';

const { en, es } = assistantMessages;

const EUR = { currency: 'EUR', decimals: 2 };
const t = (key: string, values?: Record<string, unknown>) => (values ? `${key}${JSON.stringify(values)}` : key);
const opts = { locale: 'es-ES', money: EUR, t };
/** The card's format with a real catalogue's words, as the screen says them. */
const said = (catalogue: unknown) => ({
  ...opts,
  t: (key: string) => String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], catalogue)),
});

function card(fields: Partial<AssistantCard> = {}): AssistantCard {
  const more: AssistantField[] = [
    { name: 'online', label: 'Online', kind: 'bool', value: true },
    { name: 'note', label: 'Note', kind: 'empty', value: null },
  ];
  return serviceCard(more, fields);
}

describe('each datum', () => {
  it('an amount marked in cents is written in the business’s currency', () => {
    expect(fieldText(card().fields[1], opts)).toBe('15,00\u00a0€');
  });

  it('an amount marked signed says over or short as Cash register does: + over, - short, none at zero', () => {
    const difference = (value: number) => ({ name: 'difference', label: 'Diferencia', kind: 'money' as const, value, signed: true });
    expect(fieldText(difference(13790), opts)).toBe('+137,90 €');
    expect(fieldText(difference(-490), opts)).toBe('-4,90 €');
    expect(fieldText(difference(0), opts)).toBe('0,00 €');
    expect(fieldText(difference(13790), { ...opts, locale: 'en' })).toBe('+€137.90');
    // Until the business's currency is known, a dash has no sign either.
    expect(fieldText(difference(13790), { locale: 'en', t })).toBe('—');
    // Any other amount, positive as it is, never gets one; nor does a datum that is no amount, whatever it says.
    expect(fieldText(card().fields[1], opts)).toBe('15,00 €');
    expect(fieldText({ name: 'duration', label: 'Duration', kind: 'text', value: 1500, signed: true }, opts)).toBe('1500');
  });

  it('an amount that carries its own currency (a preview’s, as its read answers it) is written in it, not the business’s', () => {
    // An invoice issued in euros and rectified after the business moved to Poland stays in euros.
    const PLN = { currency: 'PLN', decimals: 2 };
    const total = { name: 'total_amount', label: 'Total', kind: 'money' as const, value: -12100, money: EUR };
    expect(fieldText(total, { ...opts, money: PLN })).toBe('-121,00 €');
    expect(fieldText(total, { locale: 'en', money: PLN, t })).toBe('-€121.00');
    // Even before the business's is known; with its sign when it is a difference.
    expect(fieldText(total, { locale: 'es-ES', t })).toBe('-121,00 €');
    expect(fieldText({ ...total, value: 4200, signed: true }, { ...opts, money: PLN })).toBe('+42,00 €');
    // One that carries none is in the business's.
    expect(fieldText({ ...total, money: null }, { ...opts, money: PLN })).toBe('-121,00 zł');
    expect(fieldText(card().fields[1], { ...opts, money: PLN })).toBe('15,00 zł');
  });

  it('an amount is in the minor unit of its currency: a yen invoice’s total is not a hundred times less', () => {
    // Invoicing sends ¥12,100 as 12100.
    const JPY = { currency: 'JPY', decimals: 0 };
    const total = { name: 'total_amount', label: 'Total', kind: 'money' as const, value: -12100, money: JPY };
    expect(fieldText(total, { ...opts, locale: 'en' })).toBe('-¥12,100');
    expect(fieldText(card().fields[1], { locale: 'en', money: JPY, t })).toBe('¥1,500');
  });

  it('what is not marked as money stays a number', () => {
    expect(fieldText({ name: 'duration', label: 'Duration', kind: 'text', value: 1500 }, opts)).toBe('1500');
  });

  it('a yes or no in words, an empty one as a dash', () => {
    expect(fieldText(card().fields[2], opts)).toBe('assistant.card.yes');
    expect(fieldText(card().fields[3], opts)).toBe('—');
  });

  it('a list of lines says how many, a nested object never breaks the card', () => {
    expect(fieldText({ name: 'rows', label: 'Rows', kind: 'list', value: [{ qty: 1 }, { qty: 2 }, { qty: 3 }] }, opts)).toBe(
      'assistant.card.items{"count":3}',
    );
    expect(fieldText({ name: 'address', label: 'Address', kind: 'object', value: { city: 'Vigo' } }, opts)).toBe('Vigo');
  });
});

describe('a datum that is a list', () => {
  // A list the server put in words (`named`) is said one record after another, every one: the card is what the person
  // checks before it runs. A list of texts sent as they are (codes nobody names) still says how many.
  const list = (value: unknown[], named = true) => ({ name: 'printers', label: 'Impresoras', kind: 'list' as const, value, named });
  /** The screen's words, with their values and the plural the catalogue picks (`a | b | c`: none, one, more). */
  const spoken = (catalogue: unknown) => ({
    ...opts,
    t: (key: string, values: Record<string, unknown> = {}) => {
      const text = String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], catalogue));
      const forms = text.split(' | ');
      const count = Number(values.count ?? 2);
      const form = forms.length === 3 ? forms[Math.min(count, 2)] : forms[0];
      return form.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
    },
  });

  it('says the records the server names, one after another (printing.device.update’s printers)', () => {
    expect(fieldText(list(['E2E PAC Caja', 'E2E PAC Cocina']), spoken(es))).toBe('E2E PAC Caja, E2E PAC Cocina');
    expect(fieldLines([list(['Caja', 'Cocina'])], spoken(es))).toEqual(['Impresoras: Caja, Cocina']);
    expect(cardLine(card({ fields: [list(['Caja'])] }), spoken(en))).toBe('Caja');
  });

  it('says every one it names, also past four: a course of the day\'s menu, what comes in, goes out and stays', () => {
    const course = [
      'Entra: Paella de marisco (nuevo en Inventario)', 'Entra: Lubina a la plancha (nuevo en Inventario)',
      'Sale: Grilled sea bass', 'Sale: House burger', 'Se queda: Grilled rib-eye steak (siempre en el menú)',
    ];
    expect(fieldText(list(course), spoken(es))).toBe(course.join(', '));
    expect(fieldText(list(['A', 'B', 'C', 'D', 'E', 'F', 'G']), spoken(en))).toBe('A, B, C, D, E, F, G');
    // Only one it cannot name counts among the more, after all it names.
    expect(fieldText(list(['A', 'B', 'C', 'D', 'E', null]), spoken(es))).toBe('A, B, C, D, E y 1 más');
  });

  it('one it cannot name (left out: not there, or not the person’s to read) counts among the more, never by its id', () => {
    expect(fieldText(list(['Caja', null]), spoken(es))).toBe('Caja y 1 más');
    expect(fieldText(list(['Caja', null]), spoken(en))).toBe('Caja and 1 more');
    // None of them named: how many.
    expect(fieldText(list([null, null]), spoken(es))).toBe('2 elementos');
    expect(fieldText(list([null]), spoken(en))).toBe('1 item');
  });

  it('a value is said as one on top: a figure, a yes or no, an amount in its currency', () => {
    expect(fieldText(list([10, 20]), opts)).toBe('10, 20');
    expect(fieldText(list([true, false]), opts)).toBe('assistant.card.yes, assistant.card.no');
    expect(fieldText(list([{ kind: 'money', value: 150 }, { kind: 'money', value: 1200, money: { currency: 'USD', decimals: 2 } }]), opts)).toBe(
      // A decimal comma inside each amount: a semicolon between them, as between moments.
      '1,50\u00a0€; 12,00\u00a0$',
    );
  });

  it('lines (objects or lists) say how many: which datum names a line, only its app knows', () => {
    // A line whose record the server left out would read as a bare quantity or price («2 · 3,00 €»).
    expect(fieldText(list([{ quantity: 2, unit_price: { kind: 'money', value: 300 } }], false), spoken(es))).toBe('1 elemento');
    expect(fieldText(list([{}], false), spoken(es))).toBe('1 elemento');
    expect(fieldText(list([['a'], ['b']], false), spoken(en))).toBe('2 items');
    // Even marked, a line is never said by a bare figure, also one written as text: it counts among the more.
    expect(fieldText(list(['Caja', { quantity: 2 }]), spoken(es))).toBe('Caja y 1 más');
    expect(fieldText(list([{ quantity: 2, unit_price: { kind: 'money', value: 300 } }]), spoken(es))).toBe('1 elemento');
    expect(fieldText(list(['Caja', { qty: '6' }]), spoken(es))).toBe('Caja y 1 más');
    // Nor is an item that is a list said by what it carries.
    expect(fieldText(list(['Caja', ['Cocina']]), spoken(es))).toBe('Caja y 1 más');
  });

  it('a line that carries only its record is said by the name the server gave it (a booking’s services)', () => {
    const services = { name: 'services', label: 'Servicios', kind: 'list' as const, value: [{ service_id: 'Corte de pelo' }], named: true };
    expect(fieldLines([services], spoken(es))).toEqual(['Servicios: Corte de pelo']);
    expect(fieldText(list([{ service_id: 'Haircut' }, { service_id: 'Colour' }]), spoken(en))).toBe('Haircut, Colour');
    // One the server left out (not the person's to read): among the more, never by its id.
    expect(fieldText(list([{ service_id: 'Corte de pelo' }, {}]), spoken(es))).toBe('Corte de pelo y 1 más');
    // A list the server did not mark still says how many.
    expect(fieldText(list([{ service_id: 'Corte de pelo' }], false), spoken(es))).toBe('1 elemento');
    // An empty datum beside its record (the name a model writes as null, or empty) does not show: the line still
    // carries only its record. A line with nothing but empty data says nothing.
    const beside = [{ service_id: 'Corte de pelo', service: null }, { service: '', service_id: 'Tinte' }];
    expect(fieldText(list(beside), spoken(es))).toBe('Corte de pelo, Tinte');
    expect(fieldText(list([{ service_id: 'Corte de pelo' }, { service: null }]), spoken(es))).toBe('Corte de pelo y 1 más');
  });

  it('a line that carries its record and figures is said by the record’s name and each figure (a reception of goods)', () => {
    const products = { name: 'items', label: 'Productos', kind: 'list' as const, value: [{ product_id: 'Vino tinto', qty: '6' }], named: true };
    expect(fieldLines([products], spoken(es))).toEqual(['Productos: Vino tinto · 6']);
    expect(cardLine(card({ fields: [products] }), spoken(es))).toBe('Vino tinto · 6');
    // Its name first, wherever the model wrote it; a quantity as the screens write one, an amount as money.
    expect(fieldText(list([{ qty: '2.500', product_id: 'Harina', unit_cost: { kind: 'money', value: 450 } }]), spoken(es))).toBe(
      'Harina · 2,5 · 4,50 €',
    );
    expect(fieldText(list([{ product_id: 'Agua', qty: 1500 }]), spoken(es))).toBe('Agua · 1.500');
    expect(fieldText(list([{ product_id: 'Harina', qty: '-0.5' }]), spoken(es))).toBe('Harina · -0,5');
    expect(fieldText(list([{ product_id: 'Café', quantity: 2 }, { service_id: 'Bono corte', sessions: 5 }]), spoken(en))).toBe(
      'Café · 2, Bono corte · 5',
    );
    // A decimal comma inside a line: a semicolon between lines, as between moments.
    expect(fieldText(list([{ product_id: 'Harina', qty: '2.5' }, { product_id: 'Sal', qty: 1 }]), spoken(es))).toBe('Harina · 2,5; Sal · 1');
    // One the server left out: among the more, never by a bare figure.
    expect(fieldText(list([{ product_id: 'Café', quantity: 2 }, { quantity: 3 }]), spoken(es))).toBe('Café · 2 y 1 más');
    // A yes or no is no figure; a list the server did not mark still says how many.
    expect(fieldText(list([{ product_id: 'Café', gift: true }]), spoken(es))).toBe('1 elemento');
    expect(fieldText(list([{ product_id: 'Vino tinto', qty: '6' }], false), spoken(es))).toBe('1 elemento');
  });

  it('a line the server marks is said by each of its texts and then its figures: a field’s value, intervals, holidays', () => {
    const values = { name: 'field_values', label: 'Campos personalizados', kind: 'list' as const, named: true };
    const value = [{ field_id: 'Preferencia de mesa', value: 'Terraza' }];
    expect(fieldLines([{ ...values, value }], spoken(es))).toEqual(['Campos personalizados: Preferencia de mesa · Terraza']);
    const intervals = [{ open_time: '09:00', close_time: '14:00' }, { open_time: '17:00', close_time: '20:00' }];
    expect(fieldText(list(intervals), spoken(es))).toBe('09:00 · 14:00, 17:00 · 20:00');
    // An empty list beside them (a closed day's intervals) does not show, as no empty datum does.
    const holidays = ['1 ene 2027', '6 ene 2027', '26 mar 2027', '1 may 2027', '15 ago 2027'].map((date, index) => ({
      date,
      name: ['Año Nuevo', 'Epifanía del Señor', 'Viernes Santo', 'Fiesta del Trabajo', 'Asunción de la Virgen'][index],
      intervals: [],
    }));
    expect(fieldText(list(holidays), spoken(es))).toBe(
      '1 ene 2027 · Año Nuevo, 6 ene 2027 · Epifanía del Señor, 26 mar 2027 · Viernes Santo, 1 may 2027 · Fiesta del Trabajo, ' +
        '15 ago 2027 · Asunción de la Virgen',
    );
    // A manual invoice's line: what is invoiced and its tax category, then its quantity and its price.
    const line = { description: 'Room hire', quantity: '1', unit_price: { kind: 'money', value: 12397 }, tax_category_key: 'General' };
    expect(fieldText(list([line]), { ...spoken(en), locale: 'en' })).toBe('Room hire · General · 1 · €123.97');
  });

  it('a list of texts the server did not name says how many, never its codes (flow.flow.grant’s operations)', () => {
    const operations = { name: 'operations', label: 'Permisos', kind: 'list' as const, value: ['sale.sale.create', 'invoice.invoice.issue'] };
    expect(fieldText(operations, spoken(es))).toBe('2 elementos');
    expect(fieldLines([operations], spoken(es))).toEqual(['Permisos: 2 elementos']);
    // How many, alone, says nothing of what: first on the line too, it says its name.
    expect(cardLine(card({ fields: [operations] }), spoken(es))).toBe('Permisos: 2 elementos');
    expect(fieldText(list(['sale', 'invoice'], false), spoken(en))).toBe('2 items');
  });

  it('moments said with a comma are told apart: a semicolon between them (appointment.appointment.bulk_create’s starts)', () => {
    const starts = list(['2 nov 2026, 10:00', '9 nov 2026, 10:00', '16 nov 2026, 10:00', '23 nov 2026, 10:00', '30 nov 2026, 10:00']);
    expect(fieldText(starts, spoken(es))).toBe(
      '2 nov 2026, 10:00; 9 nov 2026, 10:00; 16 nov 2026, 10:00; 23 nov 2026, 10:00; 30 nov 2026, 10:00',
    );
    expect(fieldText(list(['2 nov 2026, 10:00', '9 nov 2026, 10:00']), spoken(es))).toBe('2 nov 2026, 10:00; 9 nov 2026, 10:00');
    // Names without a comma keep the comma between them.
    expect(fieldText(list(['Caja', 'Cocina']), spoken(es))).toBe('Caja, Cocina');
    // One item with a comma is enough: a name that carries one would run into the next.
    expect(fieldText(list(['García, Ana', 'Eva Gil']), spoken(es))).toBe('García, Ana; Eva Gil');
  });

  it('an empty one says it carries none', () => {
    expect(fieldText(list([]), spoken(es))).toBe('ningún elemento');
  });
});

describe('a datum that is an object', () => {
  // Like an address on a summary or a variant on a ticket, an object is said by its values, never by its inner keys;
  // its own name is the datum's.
  const template = {
    name: 'template',
    label: 'Plantilla',
    kind: 'object' as const,
    value: { name: 'cita_recordatorio', language: 'es', variables: ['Ana', '10:00'] },
  };

  it('says its values, never their keys (whatsapp_inbox.message.send’s template)', () => {
    expect(fieldText(template, opts)).toBe('cita_recordatorio · es · Ana, 10:00');
    expect(fieldLines([template], opts)).toEqual(['Plantilla: cita_recordatorio · es · Ana, 10:00']);
    const line = cardLine(card({ fields: [{ name: 'to', label: 'Teléfono', kind: 'text', value: '+34600111222' }, template] }), opts);
    expect(line).toBe('+34600111222 · Plantilla: cita_recordatorio · es · Ana, 10:00');
    expect(line).not.toMatch(/\b(name|language|variables):/);
    // First on the line, its values would run into the line's own: it says its name too.
    expect(cardLine(card({ fields: [template] }), opts)).toBe('Plantilla: cita_recordatorio · es · Ana, 10:00');
  });

  it('leaves out its empty data; one with none is a dash', () => {
    expect(fieldText({ ...template, value: { name: 'cita_recordatorio', language: null, variables: [], header_sample: '' } }, opts)).toBe(
      'cita_recordatorio',
    );
    expect(fieldText({ ...template, value: { language: null, variables: [] } }, opts)).toBe('—');
  });

  it('within it, an object or a list is said the same way, and a yes or no in words', () => {
    const content = { hero: { title: 'Hola', visible: true }, gallery: [{ url: 'a.jpg' }, { url: 'b.jpg' }], footer: { visible: false } };
    expect(fieldText({ name: 'content', label: 'Contenido', kind: 'object', value: content }, opts)).toBe(
      'Hola · assistant.card.yes · a.jpg, b.jpg · assistant.card.no',
    );
  });

  it('a key that is a figure is data, not a name, and stays: the face value of what was counted', () => {
    // A JavaScript object gives its whole-number keys in ascending order, as they come.
    const denominations = { bills: { '50': 2, '20': 1 }, coins: { '0.50': 4 } };
    expect(fieldText({ name: 'denominations', label: 'Billetes y monedas', kind: 'object', value: denominations }, opts)).toBe(
      '20: 1 · 50: 2 · 0.50: 4',
    );
    // A figure written with a decimal comma is one too; one counted as nothing is left out, as any empty datum.
    expect(fieldText({ name: 'denominations', label: 'Billetes y monedas', kind: 'object', value: { '0,50': 4, '20': null } }, opts)).toBe(
      '0,50: 4',
    );
  });

  it('a key with a figure only in part of it is still a name: an address’s line1 (cart_checkout’s free fields)', () => {
    const address = { line1: 'Calle Mayor 1', '2nd_line': '2º B', postal_code: '36201', city: 'Vigo' };
    expect(fieldText({ name: 'shipping_address', label: 'Dirección de envío', kind: 'object', value: address }, opts)).toBe(
      'Calle Mayor 1 · 2º B · 36201 · Vigo',
    );
  });

  it('an amount within it is written as one on top: its currency, the same symbol, never the server’s words', () => {
    // An amount inside an object takes the same symbol as the one on top of the card, never the server's own words for
    // it («1,50 US$», «1,50 PLN»).
    const PLN = { currency: 'PLN', decimals: 2 };
    const USD = { currency: 'USD', decimals: 2 };
    const JPY = { currency: 'JPY', decimals: 0 };
    const line = (amount: unknown) => ({ name: 'line', label: 'Línea', kind: 'object' as const, value: { text: 'Café', unit_price: amount } });
    const top = (money?: typeof USD) => ({ name: 'price', label: 'Precio', kind: 'money' as const, value: 150, money });
    // In the business's currency, the card's own.
    expect(fieldText(line({ kind: 'money', value: 150 }), { ...opts, money: PLN })).toBe('Café · 1,50 zł');
    expect(fieldText(top(), { ...opts, money: PLN })).toBe('1,50 zł');
    // In the one its write names, with its decimals.
    expect(fieldText(line({ kind: 'money', value: 150, money: USD }), opts)).toBe('Café · 1,50 $');
    expect(fieldText(top(USD), opts)).toBe('1,50 $');
    expect(fieldText(line({ kind: 'money', value: 1500, money: JPY }), opts)).toBe('Café · 1.500 ¥');
    // Inside a list inside an object, the same.
    const order = { lines: [{ text: 'Té', unit_price: { kind: 'money', value: 1200 } }] };
    expect(fieldText({ name: 'order', label: 'Pedido', kind: 'object', value: order }, opts)).toBe('Té · 12,00 €');
    // What only looks like one is said by its values, as any other.
    expect(fieldText(line({ kind: 'money', value: 150, note: 'x' }), opts)).toBe('Café · money · 150 · x');
    expect(fieldText(line({ kind: 'money', value: '150' }), opts)).toBe('Café · money · 150');
    expect(fieldText(line({ kind: 'cash', value: 150 }), opts)).toBe('Café · cash · 150');
  });

  it('a secret stays hidden as the server sends it', () => {
    expect(fieldText({ name: 'login', label: 'Acceso', kind: 'object', value: { user: 'ana', password: '••••••••' } }, opts)).toBe(
      'ana · ••••••••',
    );
  });

  it('a known datum is named in the person’s language; another by its own title', () => {
    expect(fieldLabelKey('price')).toBe('assistant.card.fields.price');
    // The app a card turns on or off (base.app.enable/disable): «App» in both languages.
    expect(fieldLabelKey('app')).toBe('assistant.card.fields.app');
    expect(fieldLabelKey('tax_category_key')).toBeNull();
  });
});

describe('the lines of a dangerous write', () => {
  it('each datum by its name in the person’s language, else by the label the server gives it, and its value in words', () => {
    // What the write sends and what it will do (its preview) are both said this way.
    expect(fieldLines(card().fields.slice(0, 2), opts)).toEqual([
      'assistant.card.fields.name: Corte caballero',
      'assistant.card.fields.price: 15,00\u00a0€',
    ]);
    expect(fieldLines([{ name: 'expected_balance', label: 'Efectivo esperado', kind: 'money', value: 23000 }], opts)).toEqual([
      'Efectivo esperado: 230,00\u00a0€',
    ]);
    expect(fieldLines([], opts)).toEqual([]);
  });

  // The server marks `titled` a datum whose title its app wrote: a transferred check is a «Check», never the screen's
  // «Record» for an `id`.

  it('a datum its app titles is called by that title, over the screen’s word for its name', () => {
    const check = { name: 'id', kind: 'text' as const, value: '5 (Terraza)', titled: true };
    expect(fieldLines([{ ...check, label: 'Cuenta' }], said(es))).toEqual(['Cuenta: 5 (Terraza)']);
    expect(fieldLines([{ ...check, label: 'Check' }], said(en))).toEqual(['Check: 5 (Terraza)']);
  });

  it('one its app does not title keeps the screen’s word for its name, in English and in Spanish', () => {
    // The server's label for an untitled `id` is the model's («ID»), or pydantic's made-up title for another.
    const device = { name: 'id', label: 'ID', kind: 'text' as const, value: 'Barra' };
    const name = { name: 'name', label: 'Name', kind: 'text' as const, value: 'Corte caballero' };
    expect(fieldLines([device, name], said(es))).toEqual(['Registro: Barra', 'Nombre: Corte caballero']);
    expect(fieldLines([device, name], said(en))).toEqual(['Record: Barra', 'Name: Corte caballero']);
    expect(fieldLines([{ ...device, titled: false }], said(es))).toEqual(['Registro: Barra']);
  });
});

describe('the one line of a normal write', () => {
  // A new product left out its category and its code, twenty new tables their seats and their shape: the line said
  // only its first three data, and who confirmed did not see what the assistant had chosen for them.
  it('says every datum it sends, however many, each by its name after the first', () => {
    const datum = (name: string, label: string, value: unknown, kind: AssistantField['kind'] = 'text'): AssistantField => ({ name, label, kind, value });
    const product = card({
      fields: [
        datum('name', 'Nombre', 'Tarta de la abuela QA'),
        datum('price', 'Precio', 550, 'money'),
        datum('tax_category_key', 'Categoría fiscal', 'Restauración — comida · 10 %'),
        datum('sku', 'SKU', 'TARTA-ABUELA'),
        { ...datum('category_ids', 'Categorías', ['Postres'], 'list'), named: true },
      ],
    });
    expect(cardLine(product, said(es))).toBe(
      'Tarta de la abuela QA · Precio: 5,50\u00a0€ · Categoría fiscal: Restauración — comida · 10 % · SKU: TARTA-ABUELA · Categorías: Postres',
    );
    const tables = card({
      fields: [
        datum('zone', 'Zona', 'Sala'),
        datum('count', 'Recuento', 20),
        datum('start_number', 'Primer número', 9),
        datum('capacity', 'Aforo', 4),
        { ...datum('shape', 'Forma', 'Cuadrada'), choice: true },
      ],
    });
    expect(cardLine(tables, said(es))).toBe('Sala · Recuento: 20 · Primer número: 9 · Aforo: 4 · Forma: Cuadrada');
  });

  it('says its data, never the empty ones', () => {
    expect(cardLine(card(), opts)).toBe('Corte caballero · assistant.card.fields.price: 15,00\u00a0€ · Online: assistant.card.yes');
  });

  // A bare «Sí» says nothing of what it turns on (the drawer's settings read «Sí · Sí»). Each yes or no goes by the name
  // of its datum, as a dangerous write's lines say it.
  const drawer = (opening: boolean, closing: boolean, labels: [string, string]) =>
    card({
      operation: 'cash_register.settings.update',
      app: 'cash_register',
      app_name: 'Caja',
      action: 'update',
      fields: [
        { name: 'require_opening_balance', label: labels[0], kind: 'bool', value: opening },
        { name: 'require_closing_balance', label: labels[1], kind: 'bool', value: closing },
      ],
    });

  it('says a yes or a no by the name of its datum, in Spanish and in English', () => {
    const es_ = drawer(true, true, ['Exigir fondo de apertura', 'Exigir recuento al cierre']);
    expect(cardLine(es_, said(es))).toBe('Exigir fondo de apertura: Sí · Exigir recuento al cierre: Sí');
    const en_ = drawer(true, false, ['Require an opening float', 'Require a count to close']);
    expect(cardLine(en_, said(en))).toBe('Require an opening float: Yes · Require a count to close: No');
  });

  it('names a yes or a no as the dangerous lines do, and leaves only what the write is about by its value', () => {
    const product = card({
      fields: [
        { name: 'name', label: 'Name', kind: 'text', value: 'Café' },
        { name: 'price', label: 'Price', kind: 'money', value: 150 },
        { name: 'is_active', label: 'Activo', kind: 'bool', value: false },
      ],
    });
    expect(cardLine(product, said(es))).toBe('Café · Precio: 1,50\u00a0€ · Activo: No');
    expect(cardLine(card({ fields: [{ name: 'name', label: 'Name', kind: 'bool', value: true }] }), said(es))).toBe('Nombre: Sí');
    const titled = { name: 'name', label: 'Disponible', kind: 'bool' as const, value: true, titled: true };
    expect(cardLine(card({ fields: [titled] }), said(es))).toBe('Disponible: Sí');
  });

  // The data below are the Hub's, as its server draws them, each with the label its screen gives it.
  const datum = (name: string, label: string, value: unknown, kind: AssistantField['kind'] = 'text'): AssistantField => ({ name, label, kind, value });
  const service = datum('service', 'Servicio', 'Mechas');

  it('after what the write is about, an amount says which one it is: the minimum price is not the price', () => {
    const minimum = card({ fields: [service, datum('min_price', 'Precio mínimo', 6500, 'money')] });
    expect(cardLine(minimum, said(es))).toBe('Mechas · Precio mínimo: 65,00 €');
    expect(cardLine(card({ fields: [service, datum('price', 'Price', 6500, 'money')] }), said(es))).toBe('Mechas · Precio: 65,00 €');
    expect(cardLine(card({ fields: [service, datum('price', 'Price', 6500, 'money')] }), { ...said(en), locale: 'en' })).toBe(
      'Mechas · Price: €65.00',
    );
  });

  it('a figure says what it is, wherever it goes: minutes, a position, a threshold, guests', () => {
    const haircut = datum('service', 'Servicio', 'Corte y peinado');
    expect(cardLine(card({ fields: [haircut, datum('duration_minutes', 'Duración (min)', 45)] }), said(es))).toBe(
      'Corte y peinado · Duración (minutos): 45',
    );
    expect(cardLine(card({ fields: [haircut, datum('duration_minutes', 'Duration (min)', 45)] }), said(en))).toBe(
      'Corte y peinado · Duration (minutes): 45',
    );
    const section = [datum('name', 'Nombre', 'Varios'), datum('tax_category_key', 'Categoría fiscal', 'Producto — general'), datum('sort_order', 'Posición', 0)];
    expect(cardLine(card({ fields: section }), said(es))).toBe('Varios · Categoría fiscal: Producto — general · Posición: 0');
    const notice = [datum('min_booking_notice', 'Antelación mínima para reservar (min)', 120), datum('allow_overlapping', 'Permitir citas solapadas', false, 'bool')];
    expect(cardLine(card({ fields: notice }), said(es))).toBe('Antelación mínima para reservar (min): 120 · Permitir citas solapadas: No');
    expect(cardLine(card({ fields: [datum('low_stock_threshold', 'Umbral de stock bajo', 12)] }), said(es))).toBe('Umbral de stock bajo: 12');
    const option = [datum('group', 'Grupo', 'Extras'), datum('name', 'Nombre', 'Extra de bacon QA'), datum('sort_order', 'Orden', 1)];
    expect(cardLine(card({ fields: option }), said(es))).toBe('Extras · Nombre: Extra de bacon QA · Orden: 1');
  });

  it('a record its name says by a bare figure says what it is too: the table and its guests', () => {
    expect(cardLine(card({ fields: [datum('table', 'Mesa', '4'), datum('guests_count', 'Comensales', 3)] }), said(es))).toBe('Mesa: 4 · Comensales: 3');
    expect(cardLine(card({ fields: [datum('latitude', 'Latitud', '40.4155')] }), said(es))).toBe('Latitud: 40.4155');
    expect(cardLine(card({ fields: [datum('min_price', 'Precio mínimo', 6500, 'money')] }), said(es))).toBe('Precio mínimo: 65,00 €');
  });

  it('a value of a closed list says which datum it is, also first: a bare «Claro» does not say what changes', () => {
    const choice = (name: string, label: string, value: string): AssistantField => ({ ...datum(name, label, value), choice: true });
    expect(cardLine(card({ fields: [choice('ui_scale', 'Tamaño de la interfaz', '110%')] }), said(es))).toBe('Tamaño de la interfaz: 110%');
    expect(cardLine(card({ fields: [choice('theme_mode', 'Apariencia', 'Claro')] }), said(es))).toBe('Apariencia: Claro');
    expect(cardLine(card({ fields: [choice('theme_mode', 'Appearance', 'Light')] }), said(en))).toBe('Appearance: Light');
    expect(cardLine(card({ fields: [service, choice('pricing_type', 'Tarifa', 'Precio fijo')] }), said(es))).toBe('Mechas · Tarifa: Precio fijo');
  });

  it('what changes on a record says what it is, also a time or a figure with its unit: the old time is not the new one', () => {
    const booking = [datum('id', 'Reserva', 'Lucía QA · 27 nov 2026 · 14:00'), datum('time', 'Time', '14:30'), datum('party_size', 'Comensales', 6)];
    expect(cardLine(card({ fields: booking }), said(es))).toBe('Lucía QA · 27 nov 2026 · 14:00 · Hora: 14:30 · Comensales: 6');
    const location = [
      datum('require_location_personal', 'Pedir la ubicación al fichar desde un dispositivo personal', true, 'bool'),
      datum('geofence_radius_m', 'Radio permitido (m)', '100 m'),
      datum('latitude', 'Latitud', '40.4155'),
    ];
    expect(cardLine(card({ fields: location }), said(es))).toBe(
      'Pedir la ubicación al fichar desde un dispositivo personal: Sí · Radio permitido (m): 100 m · Latitud: 40.4155',
    );
  });
});

describe('what a dangerous write asks to type', () => {
  it('is compared as ConfirmDialog and the server do: spaces around and case ignored', () => {
    const high = card({ risk: 'high', confirm_word: 'CONFIRMAR' });
    expect(typedMatches(high, ' CONFIRMAR ')).toBe(true);
    expect(typedMatches(high, 'confirmar')).toBe(true);
    expect(typedMatches(high, 'CONFIRMA')).toBe(false);
    expect(typedMatches(card(), '')).toBe(true);
    expect(typedMatches(card({ risk: 'high', confirm_word: '3', count: 3 }), '3')).toBe(true);
  });

  it('nothing is ever confirmed on a write that is not done from the chat', () => {
    expect(typedMatches(card({ risk: 'high', blocked: true, confirm_word: 'CONFIRMAR' }), 'CONFIRMAR')).toBe(false);
  });
});
