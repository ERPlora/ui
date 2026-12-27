import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ConfirmDialog } from '../ConfirmDialog';
import { configure, flush, mountAssistant } from './__tests__/mount-assistant';
import { serviceCard } from './__tests__/service-card';
import AssistantConfirm from './AssistantConfirm.vue';
import type { AssistantCard } from './card';
import { configureAssistant } from './config';

beforeEach(() => configure());

const NORMAL: AssistantCard = serviceCard([{ name: 'tax_category_key', label: 'Categoría fiscal', kind: 'text', value: 'general' }]);
const HIGH: AssistantCard = {
  ...NORMAL,
  operation: 'appointment.appointment.bulk_delete',
  app: 'appointment',
  app_name: 'Citas',
  action: 'bulk_delete',
  risk: 'high',
  // Ids it names no record by: the server leaves each one out, and the list still says how many.
  fields: [{ name: 'ids', label: 'Ids', kind: 'list', value: [null, null, null] }],
  count: 3,
  confirm_word: '3',
};

afterEach(() => {
  configureAssistant(undefined);
  document.body.innerHTML = '';
});

/** The dialog's body: Ionic moves the modal's content out of the component's root, into the document. */
const body = () => document.querySelector<HTMLElement>('[data-testid="assistant-confirm"]')?.textContent ?? '';

async function card(value: AssistantCard | null, more = false, locale: 'en' | 'es' = 'es') {
  const m = await mountAssistant(AssistantConfirm, { locale, props: { card: value, more, money: { currency: 'EUR', decimals: 2 } } });
  await flush();
  return { ...m, dialog: m.wrapper.findComponent(ConfirmDialog) };
}

describe('AssistantConfirm', () => {
  it('a normal write: its action, its app and its data in one line, and a click', async () => {
    const { wrapper, dialog } = await card(NORMAL);
    expect(dialog.props('open')).toBe(true);
    expect(dialog.props('title')).toBe('¿Ejecutar esta acción?');
    expect(body()).toContain('Crear en Servicios: Corte caballero · Precio: 15,00 € · Categoría fiscal: general');
    expect(dialog.props('requireText')).toBeUndefined();
    expect(dialog.props('tone')).toBe('primary');
    dialog.vm.$emit('confirm');
    expect(wrapper.emitted('decide')).toEqual([[true, '', false]]);
  });

  it.each([
    ['es', 'Carrito y pago', 'Vaciar en Carrito y pago.'],
    ['en', 'Cart & Checkout', 'Clear in Cart & Checkout.'],
  ] as const)('in %s, a normal write with no datum to show says its action and its app, never a colon with nothing after it', async (locale, app, said) => {
    const bare: AssistantCard = {
      ...NORMAL,
      operation: 'cart_checkout.cart.clear',
      app: 'cart_checkout',
      app_name: app,
      action: 'clear',
      fields: [{ name: 'note', label: 'Note', kind: 'empty', value: '' }],
    };
    await card(bare, false, locale);
    const text = document.querySelector('[data-testid="assistant-confirm"] .assistant-confirm-text')?.textContent?.trim();
    expect(text).toBe(said);
    document.body.innerHTML = '';
    await card({ ...bare, fields: [] }, false, locale);
    expect(document.querySelector('[data-testid="assistant-confirm"] .assistant-confirm-text')?.textContent?.trim()).toBe(said);
  });

  it('a colour goes by its name and its code, its swatch painted beside it as its form paints it', async () => {
    const colour: AssistantCard = {
      ...NORMAL,
      operation: 'staff.member.update',
      app: 'staff',
      app_name: 'Personal',
      action: 'update',
      fields: [
        { name: 'member', label: 'Miembro del personal', kind: 'text', value: 'Ana Martín' },
        { name: 'color', label: 'Color', kind: 'text', value: '#800080', colour: true },
      ],
    };
    await card(colour);
    const line = document.querySelector<HTMLElement>('[data-testid="assistant-confirm"] .assistant-confirm-text');
    expect(line?.textContent?.trim()).toBe('Cambiar en Personal: Ana Martín · Color: #800080');
    const swatches = [...(line?.querySelectorAll<HTMLElement>('.assistant-confirm-swatch') ?? [])];
    expect(swatches.map((swatch) => [swatch.style.background, swatch.getAttribute('aria-hidden')])).toEqual([
      ['#800080', 'true'],
    ]);
    document.body.innerHTML = '';
    await card(NORMAL);
    expect(document.querySelectorAll('[data-testid="assistant-confirm"] .assistant-confirm-swatch')).toHaveLength(0);
  });

  it('a dangerous one: every datum by its name, how many, and what to type before it runs', async () => {
    const { wrapper, dialog } = await card(HIGH);
    expect(dialog.props('tone')).toBe('danger');
    expect(dialog.props('requireText')).toBe('3');
    expect(dialog.props('consequences')).toEqual(['Registros: 3 elementos']);
    expect(body()).toContain('Borrar en Citas. Revisa cada dato antes de seguir.');
    expect(body()).toContain('Afecta a 3 registros.');
    dialog.vm.$emit('update:typed', '3');
    dialog.vm.$emit('confirm');
    expect(wrapper.emitted('decide')).toEqual([[true, '3', false]]);
  });

  it('a dangerous one says every item of a list, also past four, before it is confirmed (a day’s menu from a photo)', async () => {
    const mains = [
      'Entra: Paella de marisco (nuevo en Inventario)', 'Entra: Lubina a la plancha (nuevo en Inventario)',
      'Sale: Grilled sea bass', 'Sale: House burger', 'Se queda: Grilled rib-eye steak (siempre en el menú)',
    ];
    const renew: AssistantCard = {
      ...HIGH,
      operation: 'combo.combo.renew',
      app: 'combo',
      app_name: 'Menús y combos',
      action: 'renew',
      fields: [
        { name: 'combo', label: 'Menú', kind: 'text', value: 'Menú del día' },
        { name: 'Segundo', label: 'Segundo', kind: 'list', value: mains, named: true, titled: true },
      ],
      count: null,
      confirm_word: 'CONFIRMAR',
      preview: [{ name: 'Segundo', label: 'Segundo', kind: 'list', value: mains, named: true, titled: true }],
    };
    const { dialog } = await card(renew);
    expect(dialog.props('consequences')).toEqual(['Menú: Menú del día', `Segundo: ${mains.join(', ')}`]);
    expect(document.querySelector('.assistant-confirm-preview-lines')?.textContent?.trim()).toBe(`Segundo: ${mains.join(', ')}`);
    expect(body()).not.toContain('más');
    document.body.innerHTML = '';
    // A normal write's line too: every product it adds.
    const products = { name: 'products', label: 'Productos', kind: 'list' as const, value: ['A', 'B', 'C', 'D', 'E'], named: true };
    await card(serviceCard([products]));
    expect(body()).toContain('Productos: A, B, C, D, E');
  });

  it.each([
    ['es', 1, 'Afecta a 1 registro.'],
    ['es', 3, 'Afecta a 3 registros.'],
    ['en', 1, 'It acts on 1 record.'],
    ['en', 3, 'It acts on 3 records.'],
  ] as const)('in %s, how many it acts on (%i): the singular for one record, the plural from two (ui#117)', async (locale, count, said) => {
    const ids: AssistantCard = {
      ...HIGH,
      fields: [{ name: 'ids', label: 'Ids', kind: 'list', value: Array.from({ length: count }, () => null) }],
      count,
      confirm_word: String(count),
    };
    await card(ids, false, locale);
    const sentences = [...document.querySelectorAll('[data-testid="assistant-confirm"] .assistant-confirm-text')].map((p) =>
      p.textContent?.trim(),
    );
    expect(sentences).toContain(said);
  });

  it('a yes or a no goes by the name of its datum: the drawer’s settings say what they turn on, in Spanish and in English', async () => {
    const settings: AssistantCard = {
      ...NORMAL,
      operation: 'cash_register.settings.update',
      app: 'cash_register',
      app_name: 'Caja',
      action: 'update',
      fields: [
        { name: 'require_opening_balance', label: 'Exigir fondo de apertura', kind: 'bool', value: true },
        { name: 'require_closing_balance', label: 'Exigir recuento al cierre', kind: 'bool', value: true },
      ],
    };
    await card(settings);
    expect(body()).toContain('Cambiar en Caja: Exigir fondo de apertura: Sí · Exigir recuento al cierre: Sí');
    document.body.innerHTML = '';
    const english = { ...settings, app_name: 'Cash register' };
    english.fields = [
      { name: 'require_opening_balance', label: 'Require an opening float', kind: 'bool', value: true },
      { name: 'require_closing_balance', label: 'Require a count to close', kind: 'bool', value: false },
    ];
    await card(english, false, 'en');
    expect(body()).toContain('Change in Cash register: Require an opening float: Yes · Require a count to close: No');
  });

  it('a write outside the old list of verbs names its own, in Spanish and in English, never «Do this»', async () => {
    const rectify: AssistantCard = {
      ...HIGH,
      operation: 'invoice.invoice.rectify',
      app: 'invoice',
      app_name: 'Facturación',
      action: 'rectify',
      fields: [{ name: 'reason', label: 'Reason', kind: 'text', value: 'precio mal' }],
      count: null,
      confirm_word: 'CONFIRMAR',
    };
    await card(rectify);
    expect(body()).toContain('Rectificar en Facturación. Revisa cada dato antes de seguir.');
    document.body.innerHTML = '';
    await card({ ...rectify, app_name: 'Invoicing', confirm_word: 'CONFIRM' }, false, 'en');
    expect(body()).toContain('Rectify in Invoicing. Check each detail before you continue.');
    expect(body()).not.toContain('Do this');
  });

  it('emptying a cart says «Vaciar», not «Quitar», the verb of taking one of its lines out; a cash count says the count', async () => {
    // The server's `action` is `clear`, as when Kitchen takes a route away; the card names the verb of its whole
    // operation.
    const clear: AssistantCard = {
      ...NORMAL,
      operation: 'cart_checkout.cart.clear',
      app: 'cart_checkout',
      app_name: 'Carrito y pago',
      action: 'clear',
      fields: [{ name: 'cart_id', label: 'Carrito', kind: 'text', value: 'S-1', titled: true }],
    };
    await card(clear);
    expect(body()).toContain('Vaciar en Carrito y pago: S-1');
    document.body.innerHTML = '';
    await card({ ...clear, app_name: 'Cart & Checkout' }, false, 'en');
    expect(body()).toContain('Clear in Cart & Checkout: S-1');
    document.body.innerHTML = '';
    const count: AssistantCard = {
      ...HIGH,
      operation: 'cash_register.count.add',
      app: 'cash_register',
      app_name: 'Caja',
      action: 'add',
      fields: [{ name: 'session_id', label: 'Sesión', kind: 'text', value: '7', titled: true }],
      count: null,
      confirm_word: 'CONFIRMAR',
    };
    await card(count);
    expect(body()).toContain('Registrar arqueo en Caja. Revisa cada dato antes de seguir.');
    expect(body()).not.toContain('Añadir');
  });

  it('a dangerous one sends what the person typed, as typed, for the server to check it again (rv-hub-247)', async () => {
    const { wrapper, dialog } = await card(HIGH);
    dialog.vm.$emit('update:typed', ' 3 ');
    dialog.vm.$emit('confirm');
    expect(wrapper.emitted('decide')).toEqual([[true, ' 3 ', false]]);
  });

  it('the amounts in the currency the card brings', async () => {
    const m = await mountAssistant(AssistantConfirm, { locale: 'es', props: { card: { ...NORMAL, money: { currency: 'USD', decimals: 2 } }, more: false } });
    await flush();
    expect(body()).toContain('15,00\u00a0$');
    expect(body()).not.toContain('€');
    m.wrapper.unmount();
  });

  it('a dangerous one shows what it will do, as its app says it, before what it sends', async () => {
    // Closing the drawer must show the expected cash and the difference, not only the session and the counted cash.
    const close: AssistantCard = {
      ...HIGH,
      operation: 'cash_register.session.close',
      app: 'cash_register',
      app_name: 'Caja',
      action: 'close',
      fields: [{ name: 'closing_balance', label: 'Efectivo contado', kind: 'money', value: 25000 }],
      count: null,
      confirm_word: 'CONFIRMAR',
      preview: [
        { name: 'number', label: 'Número', kind: 'text', value: 'S-261028-0001' },
        { name: 'expected_balance', label: 'Efectivo esperado', kind: 'money', value: 23000 },
        { name: 'difference', label: 'Diferencia', kind: 'money', value: 2000, signed: true },
      ],
    };
    const { dialog } = await card(close);
    const preview = document.querySelector<HTMLElement>('[data-testid="assistant-confirm-preview"]');
    expect(preview?.textContent).toContain('Lo que va a pasar');
    // The difference with its sign, as Cash register writes it, so an excess reads at a glance; the expected cash,
    // without.
    expect([...preview!.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual([
      'Número: S-261028-0001',
      'Efectivo esperado: 230,00\u00a0€',
      'Diferencia: +20,00\u00a0€',
    ]);
    expect(dialog.props('consequences')).toEqual(['Efectivo contado: 250,00\u00a0€']);
    expect(dialog.props('requireText')).toBe('CONFIRMAR');
    document.body.innerHTML = '';
    await mountAssistant(AssistantConfirm, {
      locale: 'en',
      props: { card: { ...close, confirm_word: 'CONFIRM' }, more: false, money: { currency: 'USD', decimals: 2 } },
    });
    await flush();
    const english = document.querySelector<HTMLElement>('[data-testid="assistant-confirm-preview"]')?.textContent ?? '';
    expect(english).toContain('What will happen');
    expect(english).toContain('$230.00');
    expect(english).toContain('Diferencia: +$20.00');
  });

  it('what it will do is in the currency its read answers; what it sends, in the business’s', async () => {
    // An invoice issued in euros, rectified after the business moved to Poland, must not say «Total: -121,00 zł».
    const EUR = { currency: 'EUR', decimals: 2 };
    const rectify: AssistantCard = {
      ...HIGH,
      operation: 'invoice.invoice.rectify',
      app: 'invoice',
      app_name: 'Facturación',
      action: 'rectify',
      fields: [
        { name: 'number', label: 'Número', kind: 'text', value: 'F2026-0001' },
        { name: 'refund_cents', label: 'Devolución', kind: 'money', value: 500 },
      ],
      count: null,
      confirm_word: 'CONFIRMAR',
      preview: [
        { name: 'next_number', label: 'Siguiente número', kind: 'text', value: 'RECT2026-0001' },
        { name: 'total_amount', label: 'Total', kind: 'money', value: -12100, money: EUR },
        { name: 'balance', label: 'Saldo', kind: 'money', value: 300, money: null },
      ],
    };
    const m = await mountAssistant(AssistantConfirm, {
      locale: 'es',
      props: { card: rectify, more: false, money: { currency: 'PLN', decimals: 2 } },
    });
    await flush();
    const dialog = m.wrapper.findComponent(ConfirmDialog);
    const preview = document.querySelector<HTMLElement>('[data-testid="assistant-confirm-preview"]');
    expect([...preview!.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual([
      'Siguiente número: RECT2026-0001',
      'Total: -121,00 €',
      'Saldo: 3,00 zł',
    ]);
    expect(dialog.props('consequences')).toEqual(['Número: F2026-0001', 'Devolución: 5,00 zł']);
  });

  it('a card whose app declares no preview shows none', async () => {
    await card(HIGH);
    expect(document.querySelector('[data-testid="assistant-confirm-preview"]')).toBeNull();
    document.body.innerHTML = '';
    await card({ ...HIGH, preview: [] });
    expect(document.querySelector('[data-testid="assistant-confirm-preview"]')).toBeNull();
  });

  it('cancelling runs nothing', async () => {
    const { wrapper, dialog } = await card(NORMAL);
    dialog.vm.$emit('cancel');
    expect(wrapper.emitted('decide')).toEqual([[false, '', false]]);
  });

  it('«Cancel all» only when more actions wait, and it stops them all', async () => {
    const single = await card(NORMAL);
    expect(document.querySelector('[data-testid="assistant-cancel-all"]')).toBeNull();
    single.wrapper.unmount();
    document.body.innerHTML = '';
    const chain = await card(NORMAL, true);
    document.querySelector<HTMLElement>('[data-testid="assistant-cancel-all"]')!.click();
    expect(chain.wrapper.emitted('decide')).toEqual([[false, '', true]]);
  });

  it('closed without a card, and it opens when one arrives and closes when it is answered', async () => {
    const { wrapper, dialog } = await card(null);
    expect(dialog.props('open')).toBe(false);
    await wrapper.setProps({ card: NORMAL });
    await flush();
    expect(dialog.props('open')).toBe(true);
    expect(body()).toContain('Crear en Servicios');
    await wrapper.setProps({ card: null });
    await flush();
    expect(dialog.props('open')).toBe(false);
    expect(wrapper.emitted('decide')).toBeUndefined();
  });
});
