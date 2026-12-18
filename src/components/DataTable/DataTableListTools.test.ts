import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, markRaw } from 'vue';

import { ApiError } from '../../sdk/errors';
import { ionIconSrc } from '../../shell/icons';
import { createShellI18n } from '../../shell/i18n';
import { PopoverStub } from '../../testing/ionic';
import { click, settle } from './__tests__/harness';
import FilePicker from '../FilePicker/FilePicker.vue';
import DataTableListTools from './DataTableListTools.vue';
import type { DataTableExportRequest } from './listTools';
import { DATA_TABLE_ICONS } from './model';
import { useTableToolMenu } from './tableToolMenu';
import type { DataTableColumn } from './types';

const toastError = vi.hoisted(() => vi.fn());
vi.mock('../../shell/toast', () => ({ toastError }));

afterEach(() => {
  toastError.mockClear();
  document.body.replaceChildren();
});

type Row = Record<string, unknown>;
const QUERY = { operation: 'sale.sale.list', params: { status: 'paid', sort: 'date' } };
const COLUMNS: DataTableColumn<Row>[] = [
  { key: 'number', label: 'Number' },
  { key: 'status', label: 'Status', filter: { type: 'select', options: [{ value: 'paid', label: 'Paid' }] } },
];

/** A piece of the project that says where it was mounted and what it was given. */
const Piece = markRaw(defineComponent({
  name: 'AnalyzePiece',
  props: {
    listQuery: { type: Object, required: true },
    title: { type: String, required: true },
    filterColumns: { type: Array, required: true },
    filters: { type: Object, required: true },
  },
  setup(props) {
    const menu = useTableToolMenu();
    return () => h('span', { 'data-testid': 'piece', 'data-in-menu': String(!!menu), 'data-title': props.title });
  },
}));

function mountTools(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en'): VueWrapper {
  return mount(DataTableListTools as Component, {
    props: {
      listQuery: QUERY,
      exportList: vi.fn().mockResolvedValue(undefined),
      pieces: [],
      title: 'Sales',
      columns: COLUMNS,
      filterColumns: [COLUMNS[1]],
      filters: { status: 'paid' },
      importable: false,
      importing: false,
      folded: false,
      testid: 'sales',
      ...props,
    },
    global: { plugins: [createShellI18n({ locale })], stubs: { IonPopover: PopoverStub } },
    attachTo: document.body,
  });
}

const hook = (w: VueWrapper, id: string): HTMLElement | null => w.element.parentElement?.querySelector(`[data-testid="sales-${id}"]`) ?? null;
const iconOf = (el: Element | null): string | null => (el?.querySelector('ion-icon') as (Element & { icon?: string }) | null)?.icon ?? null;
// Ionic's scoped elements hide their light DOM from `textContent`: what a control says is read from its markup.
const painted = (el: Element | null): string => (el?.outerHTML ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const itemTexts = (w: VueWrapper): string[] => [...w.element.querySelectorAll('[data-stub="ion-popover"] ion-item')].map(painted);
const off = (el: Element | null): boolean => (el as (Element & { disabled?: boolean }) | null)?.disabled === true;

describe('«Download»', () => {
  it('is not there without the list query or without the project’s exportList', () => {
    expect(hook(mountTools({ exportList: undefined }), 'download')).toBeNull();
    expect(hook(mountTools({ listQuery: undefined }), 'download')).toBeNull();
  });

  it('is the download icon alone, named «Download» for the reader and as its tooltip', () => {
    const button = hook(mountTools(), 'download');
    expect(button?.getAttribute('aria-label')).toBe('Download');
    expect(button?.getAttribute('title')).toBe('Download');
    expect(painted(button)).toBe('');
    expect(iconOf(button)).toBe(ionIconSrc(DATA_TABLE_ICONS.download));
  });

  it('opens a menu with Excel, PDF and CSV, each with its icon and its text', async () => {
    const w = mountTools();
    await click(hook(w, 'download'));
    expect(itemTexts(w)).toEqual(['Excel', 'PDF', 'CSV']);
    expect(iconOf(hook(w, 'download-xlsx'))).toBe(ionIconSrc(DATA_TABLE_ICONS.excel));
    expect(iconOf(hook(w, 'download-pdf'))).toBe(ionIconSrc(DATA_TABLE_ICONS.pdf));
    expect(iconOf(hook(w, 'download-csv'))).toBe(ionIconSrc(DATA_TABLE_ICONS.csv));
  });

  it('hands the project the whole list as asked: its query, the format, the title and the columns', async () => {
    const exportList = vi.fn<(request: DataTableExportRequest) => Promise<void>>().mockResolvedValue(undefined);
    const w = mountTools({ exportList });
    await click(hook(w, 'download'));
    await click(hook(w, 'download-xlsx'));
    expect(exportList).toHaveBeenCalledTimes(1);
    expect(exportList.mock.calls[0][0]).toEqual({
      operation: 'sale.sale.list',
      params: { status: 'paid', sort: 'date' },
      format: 'xlsx',
      title: 'Sales',
      columns: [{ key: 'number', label: 'Number' }, { key: 'status', label: 'Status', options: { paid: 'Paid' } }],
      filterColumns: [COLUMNS[1]],
      filters: { status: 'paid' },
    });
    expect(w.element.querySelector('[data-stub="ion-popover"]')).toBeNull();
  });

  it('shows its progress while the file is made, and cannot be pressed again until it is saved', async () => {
    let done!: () => void;
    const exportList = vi.fn(() => new Promise<void>((resolve) => (done = resolve)));
    const w = mountTools({ exportList });
    await click(hook(w, 'download'));
    await click(hook(w, 'download-pdf'));
    const button = hook(w, 'download');
    expect(off(button)).toBe(true);
    expect(button?.getAttribute('aria-label')).toBe('Preparing the download…');
    expect(button?.querySelector('ion-spinner')).not.toBeNull();
    await click(button);
    expect(exportList).toHaveBeenCalledTimes(1);
    done();
    await settle();
    expect(off(hook(w, 'download'))).toBe(false);
    expect(hook(w, 'download')?.querySelector('ion-spinner')).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('says why it failed in a toast: the server’s own words (a list over the limit), else that it could not', async () => {
    const tooMany = new ApiError(422, 'base.list.too_many_rows', 'This list has more than 2,000 rows. Filter it further.');
    const w = mountTools({ exportList: vi.fn().mockRejectedValueOnce(tooMany).mockRejectedValueOnce(new Error('boom')) });
    await click(hook(w, 'download'));
    await click(hook(w, 'download-pdf'));
    expect(toastError).toHaveBeenLastCalledWith('This list has more than 2,000 rows. Filter it further.');
    await click(hook(w, 'download'));
    await click(hook(w, 'download-csv'));
    expect(toastError).toHaveBeenLastCalledWith('The list could not be downloaded.');
    expect(off(hook(w, 'download'))).toBe(false);
  });
});

// Ionic takes about 300 ms to take a closed menu off the screen, and only then says it is gone; meanwhile the button
// under it can be pressed again. The menu that press opens is a new one: the old one going away must not close it.
describe('opened again while the last menu is still going away', () => {
  const menuShown = (w: VueWrapper): boolean => w.element.querySelector('[data-stub="ion-popover"]') !== null;
  const lastMenuGone = async (w: VueWrapper): Promise<void> => {
    w.findComponent(PopoverStub).vm.$emit('didDismiss', { detail: { role: undefined } });
    await settle();
  };

  it('after a format was picked, the new menu stays open', async () => {
    const w = mountTools();
    await click(hook(w, 'download'));
    await click(hook(w, 'download-csv'));
    await settle();
    expect(menuShown(w)).toBe(false);
    await click(hook(w, 'download'));
    await lastMenuGone(w);
    expect(menuShown(w)).toBe(true);
  });

  it('after a tap outside closed it, the new menu stays open too', async () => {
    const w = mountTools();
    await click(hook(w, 'download'));
    w.findComponent(PopoverStub).vm.$emit('willDismiss', { detail: { role: 'backdrop' } });
    await settle();
    expect(menuShown(w)).toBe(false);
    await click(hook(w, 'download'));
    await lastMenuGone(w);
    expect(menuShown(w)).toBe(true);
  });
});

describe('«Import»', () => {
  it('is there only where the list imports', () => {
    expect(hook(mountTools(), 'import')).toBeNull();
    expect(hook(mountTools({ importable: true }), 'import')).not.toBeNull();
  });

  it('is the upload icon alone, named «Import», and opens the picker for a CSV or an Excel file', async () => {
    const w = mountTools({ importable: true });
    const button = hook(w, 'import');
    expect(button?.getAttribute('aria-label')).toBe('Import');
    expect(button?.getAttribute('title')).toBe('Import');
    expect(painted(button)).toBe('');
    expect(iconOf(button)).toBe(ionIconSrc(DATA_TABLE_ICONS.import));
    const input = hook(w, 'import-file') as HTMLInputElement;
    expect(input.type).toBe('file');
    expect(input.accept).toBe('.csv,.xlsx');
    const picker = vi.spyOn(input, 'click').mockImplementation(() => {});
    await click(button);
    expect(picker).toHaveBeenCalledTimes(1);
  });

  it('asks for the file with the file picker, titled «Import», for a CSV or an Excel file', () => {
    const picker = mountTools({ importable: true }).findComponent(FilePicker);
    expect(picker.exists() && { title: picker.props('title'), accept: picker.props('accept') }).toEqual({ title: 'Import', accept: '.csv,.xlsx' });
  });

  it('hands the page the file picked, and lets the same file be picked again', async () => {
    const w = mountTools({ importable: true });
    const input = hook(w, 'import-file') as HTMLInputElement;
    const file = new File(['name\nAna'], 'customers.xlsx');
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
    await settle();
    expect(w.emitted('import')).toEqual([[file]]);
    expect(input.value).toBe('');
  });

  it('shows its progress and cannot be pressed while the page imports', () => {
    const button = hook(mountTools({ importable: true, importing: true }), 'import');
    expect(off(button)).toBe(true);
    expect(button?.getAttribute('aria-label')).toBe('Importing…');
    expect(button?.querySelector('ion-spinner')).not.toBeNull();
  });
});

describe('the project’s pieces', () => {
  it('sit in the toolbar with the list query, the title and the filters the table has', () => {
    const w = mountTools({ pieces: [Piece] });
    const piece = w.findComponent(Piece);
    expect(piece.props()).toEqual({ listQuery: QUERY, title: 'Sales', filterColumns: [COLUMNS[1]], filters: { status: 'paid' } });
    expect(piece.element.getAttribute('data-in-menu')).toBe('false');
  });
});

describe('folded, on a phone with more than one tool', () => {
  const folded = { folded: true, importable: true, pieces: [Piece] };

  it('is one «List actions» button in their place', () => {
    const w = mountTools(folded);
    const more = hook(w, 'list-actions');
    expect(more?.getAttribute('aria-label')).toBe('List actions');
    expect(more?.getAttribute('title')).toBe('List actions');
    expect(iconOf(more)).toBe(ionIconSrc(DATA_TABLE_ICONS.more));
    expect(hook(w, 'download')).toBeNull();
    expect(hook(w, 'import')).toBeNull();
    expect(w.findComponent(Piece).exists()).toBe(false);
  });

  it('lists each download, the import and every piece as a row with its icon and its text', async () => {
    const w = mountTools(folded);
    await click(hook(w, 'list-actions'));
    expect(itemTexts(w)).toEqual(['Download Excel', 'Download PDF', 'Download CSV', 'Import']);
    expect(iconOf(hook(w, 'import'))).toBe(ionIconSrc(DATA_TABLE_ICONS.import));
    expect(w.findComponent(Piece).element.getAttribute('data-in-menu')).toBe('true');
  });

  it('downloads from its row', async () => {
    const exportList = vi.fn().mockResolvedValue(undefined);
    const w = mountTools({ ...folded, exportList });
    await click(hook(w, 'list-actions'));
    await click(hook(w, 'download-csv'));
    expect(exportList.mock.calls[0][0]).toMatchObject({ format: 'csv', operation: 'sale.sale.list' });
  });

  it('closes before the file picker opens, so the picker gets the keyboard', async () => {
    const w = mountTools(folded);
    const picker = vi.spyOn(hook(w, 'import-file') as HTMLInputElement, 'click').mockImplementation(() => {});
    await click(hook(w, 'list-actions'));
    await click(hook(w, 'import'));
    expect(picker).not.toHaveBeenCalled();
    w.findComponent(PopoverStub).vm.$emit('didDismiss');
    await settle();
    expect(picker).toHaveBeenCalledTimes(1);
  });

  it('shows the download’s progress on its button while the file is made', async () => {
    const w = mountTools({ ...folded, exportList: vi.fn(() => new Promise<void>(() => {})) });
    await click(hook(w, 'list-actions'));
    await click(hook(w, 'download-xlsx'));
    expect(hook(w, 'list-actions')?.querySelector('ion-spinner')).not.toBeNull();
    await click(hook(w, 'list-actions'));
    expect(off(hook(w, 'download-xlsx'))).toBe(true);
  });
});

describe('in Spanish', () => {
  it('names every control and every row in the person’s language', async () => {
    const w = mountTools({ importable: true, folded: true }, 'es');
    expect(hook(w, 'list-actions')?.getAttribute('aria-label')).toBe('Acciones de la lista');
    await click(hook(w, 'list-actions'));
    expect(itemTexts(w)).toEqual(['Descargar Excel', 'Descargar PDF', 'Descargar CSV', 'Importar']);
    const inline = mountTools({ importable: true }, 'es');
    expect(hook(inline, 'download')?.getAttribute('aria-label')).toBe('Descargar');
    expect(hook(inline, 'import')?.getAttribute('aria-label')).toBe('Importar');
  });
});
