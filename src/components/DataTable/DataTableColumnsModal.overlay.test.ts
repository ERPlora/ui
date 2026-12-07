// The chooser with Ionic's real `ion-modal`, which marks itself `overlay-hidden` while closed: a closed chooser that
// lost that class covered the page and took its clicks.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component, nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { clearPage, crossBreakpoint, viewport } from './__tests__/harness';
import Part from './DataTableColumnsModal.vue';
import type { DataTableColumn } from './types';

type Item = { id: string; name: string; sku: string };
const COLUMNS: DataTableColumn<Item>[] = [
  { key: 'name', label: 'Name' },
  { key: 'sku', label: 'SKU' },
];

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

afterEach(clearPage);

describe('the closed column chooser stays hidden', () => {
  it('keeps Ionic’s overlay-hidden when the window crosses the phone width either way', async () => {
    viewport(false);
    const wrapper = mount(Part as Component, {
      props: { open: false, columns: COLUMNS, shown: COLUMNS, automatic: true },
      attachTo: document.body,
      global: { plugins: [createShellI18n({ locale: 'en' })] },
    });
    await settle();
    const modal = wrapper.find('ion-modal').element;
    expect(modal.classList).toContain('overlay-hidden');

    crossBreakpoint(true);
    await nextTick();
    await settle();
    expect(modal.classList).toContain('overlay-hidden');
    expect(modal.classList).toContain('data-table__columns-modal');

    crossBreakpoint(false);
    await nextTick();
    await settle();
    expect(modal.classList).toContain('overlay-hidden');
  });

  it('no Ionic overlay of the table takes a class binding, which Vue writes over the classes Ionic keeps on it', () => {
    const sources = Object.values(import.meta.glob<string>('./*.vue', { query: '?raw', import: 'default', eager: true }));
    const overlays = sources.flatMap((source) => [...source.matchAll(/<ion-(?:modal|popover|action-sheet|alert|loading|toast)\b[^>]*>/g)].map(([tag]) => tag));
    expect(overlays.length).toBeGreaterThan(0);
    for (const tag of overlays) expect(tag).not.toMatch(/\s(?::|v-bind:)class=/);
  });
});
