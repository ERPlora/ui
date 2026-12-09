import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { scopedRule } from './__tests__/scoped-rule';
import Part from './DataTableTags.vue';
import source from './DataTableTags.vue?raw';

const TAGS = ['Inventory', 'Taxes', 'Payment methods'];
let room = 0;

/** happy-dom lays nothing out: a label is 10px a character and the cell as wide as the test says. */
function layOut(px: number): { fire: () => void } {
  room = px;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { width: this.tagName === 'UL' ? room : (this.textContent ?? '').length * 10 } as DOMRect;
  });
  return mockResizeObserver();
}

async function mountTags(props: Record<string, unknown> = {}) {
  const cell = mount(Part, { props: { tags: TAGS, ...props }, attachTo: document.body });
  await nextTick();
  return cell;
}

const shown = (cell: Awaited<ReturnType<typeof mountTags>>) =>
  cell.findAll('li').filter((li) => !li.classes('data-table__gave-way')).map((li) => li.text());

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('DataTableTags: the labels of a cell', () => {
  it('one list with every label while they fit', async () => {
    layOut(400);
    expect(shown(await mountTags())).toEqual(TAGS);
  });

  it('the ones that fit and how many are left; the rest stay for a screen reader, which the «+N» does not bother', async () => {
    layOut(200);
    const cell = await mountTags();
    expect(shown(cell)).toEqual(['Inventory', 'Taxes', '+1']);
    expect(cell.findAll('li').map((li) => li.text())).toEqual([...TAGS, '+1']);
    expect(cell.findAll('li').at(-1)?.attributes('aria-hidden')).toBe('true');
  });

  it('counts again when the cell changes its width and when the row changes its labels', async () => {
    const boxes = layOut(200);
    const cell = await mountTags();
    room = 130;
    boxes.fire();
    await nextTick();
    expect(shown(cell)).toEqual(['Inventory', '+2']);
    await cell.setProps({ tags: ['Tax', 'POS', 'ABC'] });
    await nextTick();
    expect(shown(cell)).toEqual(['Tax', 'POS', 'ABC']);
  });

  it('while the table measures the column, its labels are all there, whole, and no «+N»', () => {
    expect(scopedRule(source, '[data-measuring] .data-table__tag--alone')).toBe('flex: none;');
    expect(scopedRule(source, '[data-measuring] .data-table__tag--rest')).toBe('display: none;');
    expect(scopedRule(source, '.data-table__tags')).toContain('position: relative;');
  });

  it('whole under the opened row: every label and no «+N», however narrow', async () => {
    layOut(60);
    const cell = await mountTags({ whole: true });
    expect(shown(cell)).toEqual(TAGS);
  });
});
