// On a phone the bar of an issued invoice read «Factura FACT-2026-» over «000001»: a title longer than the room takes a
// second line, and the browser may break a line after a hyphen.
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import AppTopbar from './AppTopbar.vue';
import { createShellI18n } from './i18n';

async function titleOf(props: { title: string; section?: string }) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] });
  await router.push('/');
  const bar = mount(AppTopbar, { props, global: { plugins: [router, createShellI18n({ locale: 'es' })] } });
  return bar.get('ion-title > .topbar-title');
}

describe('AppTopbar: a number in its title', () => {
  it('keeps the number of an invoice joined by hyphens in a piece of its own, and the words around it as they are', async () => {
    const title = await titleOf({ title: 'Factura FACT-2026-000001' });
    expect(title.findAll('.ep-title-text__whole').map((piece) => piece.text())).toEqual(['FACT-2026-000001']);
    expect(title.element.textContent).toBe('Factura FACT-2026-000001');
  });

  it('still reads its section after the title, apart from it by a space', async () => {
    const title = await titleOf({ title: 'Venta 20261231-0005', section: 'Detalle' });
    expect(title.element.textContent).toBe('Venta 20261231-0005 Detalle');
    expect(title.get('.topbar-section').text()).toBe('Detalle');
  });
});
