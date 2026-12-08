// `fileDrop`: with it, the whole table takes the files dragged from the computer, says so while they are over it and
// hands them over in `filesDrop`; without it, the table leaves drags alone as it always did.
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

/** A table on a page, under the page's header. */
function onPage(props: Record<string, unknown>, locale: 'en' | 'es' = 'en') {
  const header = document.createElement('ion-header');
  const anchor = document.createElement('div');
  document.body.append(header, anchor);
  const table = mountTable({ columns: NAME, title: 'Expenses', ...props }, { attachTo: anchor, locale });
  return { table, header };
}

const overlay = (t: ReturnType<typeof mountTable>) => t.find('.data-table > .file-drop');

afterEach(clearPage);

describe('DataTable · fileDrop', () => {
  it('is off by default: no notice, nothing taken, nothing handed over', async () => {
    const { table } = onPage({ rows: PEOPLE });
    await settle();
    const row = table.get('tbody tr').element;
    fire(row, 'dragenter');
    await settle();
    expect(overlay(table).exists()).toBe(false);
    expect(fire(row, 'drop').defaultPrevented).toBe(false);
    expect(table.emitted('filesDrop')).toBeUndefined();
  });

  it('on, says over the whole table that it takes the files and hands over all those dropped on a row', async () => {
    const { table } = onPage({ rows: PEOPLE, fileDrop: true, testid: 'expenses' });
    await settle();
    const row = table.get('tbody tr').element;
    expect(fire(row, 'dragenter').defaultPrevented).toBe(true);
    await settle();
    expect(overlay(table).attributes('data-testid')).toBe('expenses-file-drop');
    expect(overlay(table).get('strong').text()).toBe('Drop the files here to upload them');
    expect(overlay(table).get('.file-drop__hint').text()).toBe('One or more at a time');
    expect(fire(row, 'drop', [bill, ticket]).defaultPrevented).toBe(true);
    await settle();
    expect(table.emitted('filesDrop')).toEqual([[[bill, ticket]]]);
    expect(overlay(table).exists()).toBe(false);
  });

  it('takes them on its toolbar and on its empty state too', async () => {
    const { table } = onPage({ rows: [], fileDrop: true, emptyMessage: 'No expenses yet' });
    await settle();
    fire(table.get('.data-table__bar').element, 'drop');
    fire(table.get('.data-table__empty').element, 'drop');
    expect(table.emitted('filesDrop')).toHaveLength(2);
  });

  it('takes nothing on the rest of the page, yet keeps the browser from opening it there', async () => {
    const { table, header } = onPage({ rows: PEOPLE, fileDrop: true });
    await settle();
    fire(header, 'dragenter');
    await settle();
    expect(overlay(table).exists()).toBe(false);
    expect(fire(header, 'drop').defaultPrevented).toBe(true);
    expect(table.emitted('filesDrop')).toBeUndefined();
  });

  it('says it in the person’s language, or in the page’s own words', async () => {
    const spanish = onPage({ rows: PEOPLE, fileDrop: true }, 'es');
    await settle();
    fire(spanish.table.get('tbody tr').element, 'dragenter');
    await settle();
    expect(overlay(spanish.table).get('strong').text()).toBe('Suelta aquí los archivos para subirlos');
    expect(overlay(spanish.table).get('.file-drop__hint').text()).toBe('Uno o varios a la vez');
    clearPage();
    const own = onPage({ rows: PEOPLE, fileDrop: true, labels: { fileDrop: 'Drop your invoices here', fileDropHint: 'PDF or images' } });
    await settle();
    fire(own.table.get('tbody tr').element, 'dragenter');
    await settle();
    expect(overlay(own.table).get('strong').text()).toBe('Drop your invoices here');
    expect(overlay(own.table).get('.file-drop__hint').text()).toBe('PDF or images');
  });
});
