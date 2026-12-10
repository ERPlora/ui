import { describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

import type { DataTableColumn } from './types';
import { DATA_ROW_DEFAULTS, useDataRow } from './useDataRow';

type Row = { id: string; name: string };
const NAME: DataTableColumn<Row> = { key: 'name', label: 'Name' };
const ANA: Row = { id: '1', name: 'Ana' };

function dataRow(clickable: boolean) {
  const props = reactive({ row: ANA, rows: [ANA] as Row[] | undefined, rowId: '1', clickable });
  const onOpen = vi.fn();
  return { props, onOpen, ...useDataRow<Row>(props, onOpen) };
}

/** A tap on the text of the name: a text of 380px shown in 90px when clipped, of 90px when it fits. */
function tapName(row: ReturnType<typeof dataRow>, pointerType: 'touch' | 'mouse', clipped = true): void {
  const span = document.createElement('span');
  Object.defineProperty(span, 'scrollWidth', { get: () => (clipped ? 380 : 90) });
  Object.defineProperty(span, 'clientWidth', { get: () => 90 });
  span.addEventListener('pointerdown', (event) => row.onPointerdown(event));
  span.addEventListener('click', (event) => row.onCellTap(event, NAME));
  span.dispatchEvent(new PointerEvent('pointerdown', { pointerType }));
  span.dispatchEvent(new MouseEvent('click'));
}

/** A click and an Enter on a piece of a cell, as they reach the row. */
function press(row: ReturnType<typeof dataRow>, piece: string): void {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td>${piece}</td>`;
  tr.addEventListener('click', row.open);
  tr.addEventListener('keydown', row.onKeydown);
  const target = tr.querySelector('.target') as HTMLElement;
  target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
}

const key = (name: string) => new KeyboardEvent('keydown', { key: name, cancelable: true });

describe('useDataRow', () => {
  it('a clickable row opens on a click, Enter or Space, and the key does nothing else', () => {
    const row = dataRow(true);
    row.open(new MouseEvent('click'));
    const enter = key('Enter');
    row.onKeydown(enter);
    row.onKeydown(key(' '));
    row.onKeydown(key('a'));
    expect(row.onOpen).toHaveBeenCalledTimes(3);
    expect(row.onOpen).toHaveBeenCalledWith(ANA);
    expect(enter.defaultPrevented).toBe(true);
  });

  it.each([
    ['a button', '<button class="target">Pay</button>'],
    ['the icon of a button', '<ion-button><ion-icon class="target"></ion-icon></ion-button>'],
    ['a switch', '<ion-toggle class="target"></ion-toggle>'],
    ['a checkbox', '<ion-checkbox class="target"></ion-checkbox>'],
    ['a picture', '<img class="target" alt="">'],
    ['a link', '<a class="target" href="#/x">Invoice</a>'],
  ])('%s of a cell answers for itself: neither a tap nor Enter on it opens the row', (_, piece) => {
    const row = dataRow(true);
    press(row, piece);
    expect(row.onOpen).not.toHaveBeenCalled();
  });

  it('a tap or Enter on what a cell only shows opens the row', () => {
    const row = dataRow(true);
    press(row, '<span class="target">Ana</span>');
    expect(row.onOpen, 'once for the tap and once for the key').toHaveBeenCalledTimes(2);
  });

  it('a row that is not clickable never opens and leaves its keys alone', () => {
    const row = dataRow(false);
    row.open(new MouseEvent('click'));
    const enter = key('Enter');
    row.onKeydown(enter);
    expect(row.onOpen).not.toHaveBeenCalled();
    expect(enter.defaultPrevented).toBe(false);
  });

  it('a touch on a clipped text unfolds it; a mouse, a text that fits or a row that opens leave it', () => {
    const touched = dataRow(false);
    tapName(touched, 'touch');
    expect(touched.isUnfolded(NAME)).toBe(true);
    for (const [row, pointer, clipped] of [[dataRow(false), 'mouse', true], [dataRow(false), 'touch', false], [dataRow(true), 'touch', true]] as const) {
      tapName(row, pointer, clipped);
      expect(row.isUnfolded(NAME)).toBe(false);
    }
  });

  it('a touch on a cell where something gave way unfolds it, also when what is left fits', () => {
    const row = dataRow(false);
    const span = document.createElement('span');
    span.innerHTML = '<span>9/12/26</span><span class="data-table__gave-way">9 dic 2026</span>';
    span.addEventListener('pointerdown', (event) => row.onPointerdown(event));
    span.addEventListener('click', (event) => row.onCellTap(event, NAME));
    span.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
    span.dispatchEvent(new MouseEvent('click'));
    expect(row.isUnfolded(NAME)).toBe(true);
  });

  it('another row or another page folds its texts back', async () => {
    const row = dataRow(false);
    tapName(row, 'touch');
    row.props.row = { ...ANA };
    await nextTick();
    expect(row.isUnfolded(NAME)).toBe(false);
    tapName(row, 'touch');
    row.props.rows = [{ ...ANA }];
    await nextTick();
    expect(row.isUnfolded(NAME)).toBe(false);
  });

  it('reads the value under the column key, and names its controls in English by default', () => {
    expect(dataRow(false).valueOf(NAME)).toBe('Ana');
    expect(DATA_ROW_DEFAULTS).toMatchObject({ selectLabel: 'Select', moreLabel: 'More actions', selectable: false, clickable: false });
  });
});
