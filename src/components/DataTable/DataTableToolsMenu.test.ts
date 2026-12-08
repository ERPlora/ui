import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, markRaw } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { PopoverStub } from '../../testing/ionic';
import { click, settle, text } from './__tests__/harness';
import DataTableToolsMenu from './DataTableToolsMenu.vue';
import { useTableToolMenu } from './tableToolMenu';

const ran = vi.fn();
/** A piece that acts from the menu as a project's piece does: it closes the menu first. */
const Piece = markRaw(defineComponent({
  setup() {
    const menu = useTableToolMenu();
    return () => h('button', { 'data-testid': 'piece', onClick: () => menu?.closeThen(ran) }, 'Analyze');
  },
}));

function mountMenu(props: Record<string, unknown> = {}): VueWrapper {
  return mount(DataTableToolsMenu as Component, {
    props: {
      open: true,
      downloads: true,
      folded: false,
      busy: false,
      importable: false,
      importing: false,
      pieces: [],
      toolProps: { listQuery: { operation: 'x.y.list', params: {} }, title: '', filterColumns: [], filters: {} },
      testid: 't',
      ...props,
    },
    global: { plugins: [createShellI18n({ locale: 'en' })], stubs: { IonPopover: PopoverStub } },
  });
}

// Ionic's scoped elements hide their light DOM from `textContent`: what a row says is read from its markup.
const painted = (html: string): string => text(Object.assign(document.createElement('div'), { innerHTML: html.replace(/<[^>]*>/g, ' ') }));
const rows = (w: VueWrapper): string[] => w.findAll('ion-item').map((item) => painted(item.html()));
const off = (w: VueWrapper, id: string): boolean => (w.find(`[data-testid="${id}"]`).element as HTMLElement & { disabled?: boolean }).disabled === true;

describe('the menu of a table’s list tools', () => {
  it('beside «Download», lists the three formats by name', () => {
    expect(rows(mountMenu())).toEqual(['Excel', 'PDF', 'CSV']);
  });

  it('a format picked is handed up and the menu asks to close', async () => {
    const w = mountMenu();
    await click(w.find('[data-testid="t-download-pdf"]').element);
    expect(w.emitted('pick')).toEqual([['pdf']]);
    expect(w.emitted('close')).toHaveLength(1);
  });

  it('while a file is made, no format can be picked', async () => {
    const w = mountMenu({ busy: true });
    expect(off(w, 't-download-csv')).toBe(true);
    await click(w.find('[data-testid="t-download-csv"]').element);
    expect(w.emitted('pick')).toBeUndefined();
  });

  it('folded, lists the import, then every piece, which acts only once the menu has gone', async () => {
    const w = mountMenu({ folded: true, importable: true, pieces: [Piece] });
    expect(rows(w)).toEqual(['Download Excel', 'Download PDF', 'Download CSV', 'Import']);
    await click(w.find('[data-testid="piece"]').element);
    expect(w.emitted('close')).toHaveLength(1);
    expect(ran).not.toHaveBeenCalled();
    w.findComponent(PopoverStub).vm.$emit('didDismiss');
    await settle();
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it('folded, the import is off while the page imports', async () => {
    const w = mountMenu({ folded: true, importable: true, importing: true });
    expect(off(w, 't-import')).toBe(true);
    await click(w.find('[data-testid="t-import"]').element);
    expect(w.emitted('import')).toBeUndefined();
  });

  it('closed by a tap outside, it says so as Ionic begins taking it away, and runs nothing', async () => {
    const w = mountMenu();
    w.findComponent(PopoverStub).vm.$emit('willDismiss', { detail: { role: 'backdrop' } });
    await settle();
    expect(w.emitted('close')).toHaveLength(1);
    w.findComponent(PopoverStub).vm.$emit('didDismiss', { detail: { role: 'backdrop' } });
    await settle();
    expect(w.emitted('close')).toHaveLength(1);
    expect(w.emitted('import')).toBeUndefined();
  });

  it('once gone, says nothing: a menu opened again meanwhile is a new one that stays', async () => {
    const w = mountMenu();
    await click(w.find('[data-testid="t-download-csv"]').element);
    expect(w.emitted('close')).toHaveLength(1);
    w.findComponent(PopoverStub).vm.$emit('didDismiss', { detail: { role: undefined } });
    await settle();
    expect(w.emitted('close')).toHaveLength(1);
  });
});
