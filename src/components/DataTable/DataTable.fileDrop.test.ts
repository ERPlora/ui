// `fileDrop`: with it, the whole page of the table takes the files dragged from the computer, darkens behind a card
// that says so while they are over it, and the table hands them over in `filesDrop`; without it, the table leaves
// drags alone as it always did.
import { afterEach, describe, expect, it } from 'vitest';

import { clearPage, mountTable, NAME, PEOPLE, settle } from './__tests__/harness';

const bill = new File(['%PDF'], 'bill.pdf', { type: 'application/pdf' });
const ticket = new File(['%PDF'], 'ticket.pdf', { type: 'application/pdf' });

function fire(target: Element, type: 'dragenter' | 'dragover' | 'drop', files: File[] = [bill]): Event {
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } });
  target.dispatchEvent(event);
  return event;
}

/** A table on a page, under the page's header, with the app's menu beside the page. */
function onPage(props: Record<string, unknown>, locale: 'en' | 'es' = 'en') {
  const menu = document.createElement('nav');
  const header = document.createElement('ion-header');
  const anchor = document.createElement('div');
  document.body.append(menu, header, anchor);
  const table = mountTable({ columns: NAME, title: 'Expenses', ...props }, { attachTo: anchor, locale });
  tables.push(table);
  return { table, header, menu };
}

const tables: ReturnType<typeof mountTable>[] = [];
const overlay = () => document.body.querySelector<HTMLElement>(':scope > .file-drop');

afterEach(() => {
  tables.splice(0).forEach((table) => table.unmount());
  clearPage();
});

describe('DataTable · fileDrop', () => {
  it('is off by default: no notice, nothing taken, nothing handed over', async () => {
    const { table } = onPage({ rows: PEOPLE });
    await settle();
    const row = table.get('tbody tr').element;
    fire(row, 'dragenter');
    await settle();
    expect(overlay()).toBeNull();
    expect(fire(row, 'drop').defaultPrevented).toBe(false);
    expect(table.emitted('filesDrop')).toBeUndefined();
  });

  it('on, darkens the whole screen behind a card that says it takes the files, and hands over all those dropped', async () => {
    const { table } = onPage({ rows: PEOPLE, fileDrop: true, testid: 'expenses' });
    await settle();
    const row = table.get('tbody tr').element;
    expect(fire(row, 'dragenter').defaultPrevented).toBe(true);
    await settle();
    expect(overlay()?.dataset.testid).toBe('expenses-file-drop');
    expect(overlay()?.querySelector('strong')?.textContent).toBe('Drop the files here to upload them');
    expect(overlay()?.querySelector('.file-drop__hint')?.textContent).toBe('One or more at a time');
    expect(fire(row, 'drop', [bill, ticket]).defaultPrevented).toBe(true);
    await settle();
    expect(table.emitted('filesDrop')).toEqual([[[bill, ticket]]]);
    expect(overlay()).toBeNull();
  });

  it('takes them anywhere on the page: its toolbar, its empty state, the header and the app’s menu', async () => {
    const { table, header, menu } = onPage({ rows: [], fileDrop: true, emptyMessage: 'No expenses yet' });
    await settle();
    fire(menu, 'dragenter');
    await settle();
    expect(overlay()).not.toBeNull();
    for (const target of [table.get('.data-table__bar').element, table.get('.data-table__empty').element, header, menu]) {
      expect(fire(target, 'drop').defaultPrevented).toBe(true);
    }
    expect(table.emitted('filesDrop')).toHaveLength(4);
  });

  it('says it in the person’s language, or in the page’s own words', async () => {
    const spanish = onPage({ rows: PEOPLE, fileDrop: true }, 'es');
    await settle();
    fire(spanish.table.get('tbody tr').element, 'dragenter');
    await settle();
    expect(overlay()?.querySelector('strong')?.textContent).toBe('Suelta aquí los archivos para subirlos');
    expect(overlay()?.querySelector('.file-drop__hint')?.textContent).toBe('Uno o varios a la vez');
    tables.splice(0).forEach((table) => table.unmount());
    clearPage();
    const own = onPage({ rows: PEOPLE, fileDrop: true, labels: { fileDrop: 'Drop your invoices here', fileDropHint: 'PDF or images' } });
    await settle();
    fire(own.table.get('tbody tr').element, 'dragenter');
    await settle();
    expect(overlay()?.querySelector('strong')?.textContent).toBe('Drop your invoices here');
    expect(overlay()?.querySelector('.file-drop__hint')?.textContent).toBe('PDF or images');
  });
});
