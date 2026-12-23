import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { scopedStyle } from './__tests__/styles';
import { billless, floorTable, held, seated } from './__tests__/tables';
import FloorTileCaption from './FloorTileCaption.vue';
import type { FloorTable } from './model';

const { rule, style } = scopedStyle('FloorTileCaption.vue');

function caption(table: FloorTable = floorTable(), inactiveLabel = '') {
  const wrapper = mount(FloorTileCaption, { props: { table, inactiveLabel } });
  return { wrapper, part: (name: string) => wrapper.find(`[data-part="${name}"]`) };
}

describe('FloorTileCaption', () => {
  it('writes the status with its icon, never the colour alone', () => {
    const c = caption();
    expect(c.wrapper.classes()).toContain('table-tile__caption');
    expect(c.part('status').text()).toBe('4 pax');
    expect(c.part('status').find('ion-icon').exists()).toBe(true);
    expect(c.part('hold-name').exists()).toBe(false);
    expect(c.part('inactive').exists()).toBe(false);
  });

  it('names who holds the reservation and from what hour, apart', () => {
    const c = caption(held());
    expect(c.part('hold-name').text()).toBe('Maximiliana Fernández');
    expect(c.part('hold-time').text()).toBe('· 20:00');
    expect(caption(held({ holdTime: '' })).part('hold-time').exists()).toBe(false);
  });

  it('writes the bill of an occupied table on the line right under its guests', () => {
    const c = caption(seated({ amount: '42,50 €' }));
    expect(c.part('status').text()).toBe('Occupied · 3/4 pax');
    expect(c.part('amount').text()).toBe('42,50 €');
    expect(c.wrapper.findAll('[data-part]').map((part) => part.attributes('data-part'))).toEqual(['status', 'amount']);
  });

  it('writes a later reservation of an occupied table on its own line, under the bill', () => {
    const lines = (table: FloorTable) => [...caption(table).wrapper.element.children].map((line) => line.className.split(' ')[0]);
    expect(lines(seated({ amount: '64,00 €', holder: 'Lucía Martín', holdTime: '22:30' }))).toEqual(['table-tile__status', 'table-tile__amount', 'table-tile__hold']);
    expect(lines(seated({ amount: '42,50 €' }))).toEqual(['table-tile__status', 'table-tile__amount']);
    expect(lines(held())).toEqual(['table-tile__status', 'table-tile__hold']);
  });

  it('writes no bill for a table that is free, reserved or blocked, nor for one whose bill did not arrive', () => {
    for (const table of billless()) {
      expect(caption(table).part('amount').exists(), table.status).toBe(false);
    }
  });

  it('says why a table is greyed out', () => {
    expect(caption(floorTable(), 'Inactive').part('inactive').text()).toBe('Inactive');
  });

  it('writes a reservation name whole, over the lines it needs inside the place the table owns, its hour never split', () => {
    expect(rule('.table-tile__caption')).toContain('max-width: var(--tile-slot)');
    expect(style).not.toMatch(/ellipsis|overflow: hidden/);
    expect(rule('.table-tile__hold')).not.toContain('nowrap');
    expect(rule('.table-tile__hold-time')).toContain('white-space: nowrap');
  });

  it('is written by the usual table of the plan and not by its own, so every label reads the same', () => {
    expect(rule('.table-tile__caption')).toContain('font-size: calc(var(--tile-unit) * 0.12)');
    expect(rule('.table-tile__caption')).toContain('top: calc(100% + var(--tile-unit) * 0.17)');
  });

  it('keeps the bill whole and bold, with figures of even width, so it never wraps nor jumps as it changes', () => {
    const bill = rule('.table-tile__amount');
    expect(bill).toContain('white-space: nowrap');
    expect(bill).toContain('font-variant-numeric: tabular-nums');
    expect(bill).toContain('font-weight: 750');
  });
});
