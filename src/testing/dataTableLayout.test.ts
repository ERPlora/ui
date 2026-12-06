import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import DataTable from '../components/DataTable/DataTable.vue';
import { createShellI18n } from '../shell/i18n';
import { columnHeaders, openRow } from './dataTable';
import { clearLayout, layOutBox, mockResizeObserver, resize, ResizeObserverMock } from './dataTableLayout';

afterEach(() => {
  clearLayout();
  document.body.replaceChildren();
});

describe('mockResizeObserver: a ResizeObserver that reports when the test says so', () => {
  it('reports every box an observer watches, and nothing for one that watches nothing', () => {
    const { fire } = mockResizeObserver();
    const seen: number[] = [];
    const first = document.createElement('div');
    const second = document.createElement('div');
    const watching = new ResizeObserver((entries) => seen.push(entries.length));
    new ResizeObserver(() => seen.push(-1));
    watching.observe(first);
    watching.observe(second);
    fire();
    expect(seen).toEqual([2]);
    watching.unobserve(first);
    fire();
    expect(seen).toEqual([2, 1]);
    watching.disconnect();
    fire();
    expect(seen).toEqual([2, 1]);
    expect(watching).toBeInstanceOf(ResizeObserverMock);
  });
});

describe('layOutBox and resize: the width of a DataTable’s box in the test of a page', () => {
  const rows = [{ id: 'c1', name: 'Corte', price: '10 €', time: '30 min' }];
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'price', label: 'Price', minWidth: '5rem' },
    { key: 'time', label: 'Time', minWidth: '5rem' },
  ];
  const mountTable = () =>
    mount(DataTable as unknown as Component, { props: { rows, columns }, global: { plugins: [createShellI18n({ locale: 'en' })] } });

  it('fits the table to its box, opens a row with what did not fit, and follows the box as it changes', async () => {
    // The name keeps 8rem (128px) and the arrow that opens a row is 44px: one 80px column fits beside them.
    layOutBox(128 + 80 + 44);
    const wrapper = mountTable();
    await flushPromises();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Price']);
    expect(await openRow(wrapper, 'c1')).toEqual({ Time: '30 min' });
    await resize(1200);
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Price', 'Time']);
  });

  it('judges the media queries at the window’s width when the test gives one, and leaves them alone otherwise', () => {
    const before = window.matchMedia;
    layOutBox(356);
    expect(window.matchMedia).toBe(before);
    layOutBox(356, 390);
    expect(window.matchMedia('(max-width: 640px)').matches).toBe(true);
    expect(window.matchMedia('(min-width: 834px)').matches).toBe(false);
    expect(window.matchMedia('(min-width: 360px) and (max-width: 640px)').matches).toBe(true);
    expect(window.matchMedia('(pointer: coarse), (max-width: 834px)').matches).toBe(true);
    expect(window.matchMedia('(hover: hover)').matches).toBe(false);
    expect(window.matchMedia('(hover: hover) and (max-width: 640px)').matches).toBe(false);
  });

  it('clearLayout gives the page back as it was: no width, the real ResizeObserver and media queries', () => {
    const observer = globalThis.ResizeObserver;
    const media = window.matchMedia;
    layOutBox(500, 390);
    clearLayout();
    const box = document.createElement('div');
    box.className = 'data-table__scroll';
    expect(box.clientWidth).toBe(0);
    expect(globalThis.ResizeObserver).toBe(observer);
    expect(window.matchMedia).toBe(media);
  });
});
