import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, provide } from 'vue';

import { TABLE_TOOL_MENU_KEY, type TableToolMenu, useTableToolMenu } from './tableToolMenu';

function seen(menu?: TableToolMenu): TableToolMenu | undefined {
  let found: TableToolMenu | undefined;
  const Piece: Component = {
    setup() {
      found = useTableToolMenu();
      return () => h('span');
    },
  };
  mount(
    defineComponent({
      setup() {
        if (menu) provide(TABLE_TOOL_MENU_KEY, menu);
        return () => h(Piece);
      },
    }),
  );
  return found;
}

describe('the menu a piece of a table’s toolbar is listed in', () => {
  it('is none while the piece sits in the toolbar', () => {
    expect(seen()).toBeUndefined();
  });

  it('is the folded menu that lists it, which the piece closes before it acts', () => {
    const menu = { closeThen: vi.fn() };
    expect(seen(menu)).toBe(menu);
  });
});
