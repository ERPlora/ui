import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, nextTick, ref } from 'vue';

import { SHELL_CONFIG_KEY, type ShellChrome } from '../../shell/shell-config';
import type { DataTableListQuery } from './listTools';
import { useListTools } from './useListTools';

const QUERY: DataTableListQuery = { operation: 'sale.sale.list', params: {} };
const Analyze: Component = { name: 'AnalyzePiece', render: () => h('span') };
const Share: Component = { name: 'SharePiece', render: () => h('span') };

function probe(chrome: ShellChrome | undefined, query: { value: DataTableListQuery | undefined }) {
  let tools!: ReturnType<typeof useListTools>;
  mount(
    defineComponent({
      setup() {
        tools = useListTools({ listQuery: () => query.value });
        return () => h('div');
      },
    }),
    { global: { provide: chrome ? { [SHELL_CONFIG_KEY]: { homePath: '/', chrome } } : {} } },
  );
  return tools;
}

describe('what a table offers in its toolbar', () => {
  it('downloads only with a list query and the project’s exportList', () => {
    const exportList = vi.fn();
    expect(probe({ exportList }, ref(QUERY)).download.value).toBe(true);
    expect(probe({ exportList }, ref(undefined)).download.value).toBe(false);
    expect(probe({}, ref(QUERY)).download.value).toBe(false);
    expect(probe(undefined, ref(QUERY)).download.value).toBe(false);
    expect(probe({ exportList }, ref(QUERY)).exportList).toBe(exportList);
  });

  it('mounts the project’s pieces only on a table with a list query', () => {
    const tableTools = (): Component[] => [Analyze];
    expect(probe({ tableTools }, ref(QUERY)).pieces.value).toEqual([Analyze]);
    expect(probe({ tableTools }, ref(undefined)).pieces.value).toEqual([]);
  });

  it('follows the pieces the project offers now (an app turned on, a permission granted)', async () => {
    const offered = ref<Component[]>([]);
    const tools = probe({ tableTools: () => offered.value }, ref(QUERY));
    expect(tools.pieces.value).toEqual([]);
    offered.value = [Analyze, Share];
    await nextTick();
    expect(tools.pieces.value).toEqual([Analyze, Share]);
  });
});
