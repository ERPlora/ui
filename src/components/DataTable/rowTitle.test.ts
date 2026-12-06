import { describe, expect, it } from 'vitest';

import { rowTitle } from './rowTitle';

interface Person {
  id: number;
  name: string;
  email: string;
}
const carlos: Person = { id: 1, name: 'Carlos Ruiz', email: 'carlos@example.com' };

describe('rowTitle: what names a row for a screen reader', () => {
  it('is the text the first column paints', () => {
    expect(rowTitle([{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }], carlos)).toBe('Carlos Ruiz');
  });

  it('follows the first column’s format, not its raw field', () => {
    const columns = [{ key: 'name', label: 'Name', format: (_: unknown, row: Person) => `${row.name} <${row.email}>` }];
    expect(rowTitle(columns, carlos)).toBe('Carlos Ruiz <carlos@example.com>');
  });

  it('is whichever column the page declares first', () => {
    expect(rowTitle([{ key: 'email', label: 'Email' }, { key: 'name', label: 'Name' }], carlos)).toBe('carlos@example.com');
  });

  it('is empty without columns or without text, and trims what it paints', () => {
    expect(rowTitle([], carlos)).toBe('');
    expect(rowTitle([{ key: 'missing', label: 'Missing' }], carlos)).toBe('');
    expect(rowTitle([{ key: 'name', label: 'Name', format: () => '  Ana  ' }], carlos)).toBe('Ana');
  });
});
