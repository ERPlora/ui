// Ionic paints `ion-icon` as `role="img"`, so every icon of the table must be decorative (`aria-hidden="true"`)
// and every icon-only button must carry its name (`aria-label`).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { unnamedButtons, unnamedIcons } from '../../testing/a11y';
import { PopoverStub } from '../../testing/ionic';
import { byTestId, click, ionChange, mountTable, settle, text, viewport, type Table } from './__tests__/harness';
import { tableSource as source, toolbarSource } from './__tests__/part-sources';

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const ROWS = Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1), name: `Business ${i + 1}`, total: i * 10 }));
const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'total', label: 'Total', align: 'right' as const },
];
const ACTIONS = [
  { id: 'edit', label: 'Edit', icon: 'create-outline' },
  { id: 'pay', label: 'Pay', icon: 'card-outline', showLabel: true },
  { id: 'remove', label: 'Remove', icon: 'trash-outline', menuOnly: true },
];

/** Everything the table can paint at once: toolbar, selection bar, sorted list, actions, pager. */
async function fullTable(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en'): Promise<Table> {
  const t = mountTable(
    {
      rows: ROWS,
      columns: COLUMNS,
      actions: ACTIONS,
      title: 'Businesses',
      searchKeys: ['name'],
      selectable: true,
      addable: true,
      primaryAction: { label: 'Export', icon: 'download-outline' },
      testid: 'list',
      ...props,
    },
    { locale, attachTo: document.body },
  );
  await settle();
  return t;
}

/** The `aria-label` a reader hears: on the native button hydrated Ionic hands it to, else on the host. */
const ariaLabel = (el: Element): string | null | undefined =>
  el.shadowRoot?.querySelector('button')?.getAttribute('aria-label') ?? el.getAttribute('aria-label');

const describeAll = (els: Element[]): string[] =>
  els.map((el) => `${el.tagName.toLowerCase()}.${el.className} ${el.outerHTML.slice(0, 120)}`);

describe('no unnamed icon and no unnamed button in the DataTable', () => {
  it('the table with its whole chrome: toolbar, selection bar, sort, row actions, «⋮» menu, pager', async () => {
    const t = await fullTable();
    await click(t.element.querySelector('.data-table__sort'));
    await ionChange(t.element.querySelector('tbody .data-table__row ion-checkbox')!, { checked: true });
    await click(byTestId(t, 'list-row-1-menu')[0]);
    expect(t.element.querySelector('[data-stub="ion-popover"]'), 'the row menu is open').not.toBeNull();
    expect(t.element.querySelector('.data-table__selection-bar'), 'the selection bar is shown').not.toBeNull();
    expect(t.element.querySelector('.data-table__pager-nav'), 'the pager has pages').not.toBeNull();
    expect(describeAll(unnamedIcons(t.element))).toEqual([]);
    expect(describeAll(unnamedButtons(t.element))).toEqual([]);
  });

  it('a row opened under itself, its arrows, «+N» and the column chooser', async () => {
    const t = await fullTable({ columns: [...COLUMNS, { key: 'id', label: 'Code', hidden: true }], expanded: '1' });
    expect(t.element.querySelector('.data-table__child'), 'the row is open').not.toBeNull();
    await click(byTestId(t, 'list-more-columns')[0]);
    expect(t.element.querySelector('.data-table__columns'), 'the chooser is open').not.toBeNull();
    expect(describeAll(unnamedIcons(t.element))).toEqual([]);
    expect(describeAll(unnamedButtons(t.element))).toEqual([]);
  });

  it('the failed load, the empty list and the search that finds nothing', async () => {
    for (const props of [{ error: 'The service did not answer.' }, { rows: [] }, { rows: ROWS, search: 'zzz' }]) {
      const t = await fullTable(props);
      expect(t.element.querySelector('.data-table__error ion-icon, .data-table__empty ion-icon'), JSON.stringify(props)).not.toBeNull();
      expect(describeAll(unnamedIcons(t.element)), JSON.stringify(props)).toEqual([]);
      expect(describeAll(unnamedButtons(t.element)), JSON.stringify(props)).toEqual([]);
      t.unmount();
    }
  });

  it('the pager arrows say where they go, in the language of the page; the current page is marked', async () => {
    const en = await fullTable();
    expect(ariaLabel(byTestId(en, 'list-page-prev')[0])).toBe('Previous page');
    expect(ariaLabel(byTestId(en, 'list-page-next')[0])).toBe('Next page');
    const pages = [...en.element.querySelectorAll('.data-table__page')];
    const current = (page: Element) => page.getAttribute('aria-current') ?? page.shadowRoot?.querySelector('button')?.getAttribute('aria-current');
    expect(pages.map(current)).toEqual(['page', null, null]);
    en.unmount();
    const es = await fullTable({}, 'es');
    expect(ariaLabel(byTestId(es, 'list-page-prev')[0])).toBe('Página anterior');
    expect(ariaLabel(byTestId(es, 'list-page-next')[0])).toBe('Página siguiente');
  });

  it('the sort direction, which the caret only shows, is said by the column header (aria-sort); its button is the column’s name', async () => {
    const t = await fullTable();
    const headers = () => [...t.element.querySelectorAll('.data-table__table > thead th')].filter((th) => th.querySelector('.data-table__sort'));
    expect(headers().map((h) => [text(h.querySelector('button')), h.getAttribute('aria-sort')])).toEqual([['Name', null], ['Total', null]]);
    await click(headers()[0].querySelector('button'));
    expect(headers().map((h) => h.getAttribute('aria-sort'))).toEqual(['ascending', null]);
    await click(headers()[0].querySelector('button'));
    expect(headers().map((h) => h.getAttribute('aria-sort'))).toEqual(['descending', null]);
  });
});

describe('a row action says which row it affects', () => {
  type Person = { id: string; name: string };
  const PEOPLE: Person[] = [
    { id: '1', name: 'Carlos Ruiz' },
    { id: '2', name: 'Ana Gil' },
  ];
  const ROLE = { id: 'role', label: 'Change role', icon: 'swap-horizontal-outline', showLabel: true, ariaLabel: (p: Person) => `Change role: ${p.name}` };
  const REMOVE = { id: 'remove', label: 'Remove', icon: 'trash-outline', menuOnly: true, ariaLabel: (p: Person) => `Remove ${p.name}` };
  const members = async () => {
    const t = mountTable({ rows: PEOPLE, columns: [{ key: 'name', label: 'Name' }], actions: [ROLE, REMOVE], testid: 'members' }, { attachTo: document.body });
    await settle();
    return t;
  };

  it('each row’s button is named, and titled, with its own row; its text on screen stays short', async () => {
    const t = await members();
    const buttons = ['1', '2'].map((id) => byTestId(t, `members-row-${id}-role`)[0]);
    expect(buttons.map(ariaLabel)).toEqual(['Change role: Carlos Ruiz', 'Change role: Ana Gil']);
    expect(buttons.map((b) => b.getAttribute('title'))).toEqual(['Change role: Carlos Ruiz', 'Change role: Ana Gil']);
    expect(buttons.map(text)).toEqual(['Change role', 'Change role']);
  });

  it('each row’s «⋮» item is named with its own row; its text on screen stays short', async () => {
    const t = await members();
    const named: (string | null | undefined)[] = [];
    for (const id of ['1', '2']) {
      await click(byTestId(t, `members-row-${id}-menu`)[0]);
      const item = byTestId(t, `members-row-${id}-remove`)[0];
      expect(text(item)).toBe('Remove');
      named.push(ariaLabel(item));
      // A tap on its backdrop closes the menu before another row's «⋮» is tapped.
      t.findComponent(PopoverStub).vm.$emit('willDismiss', { detail: { role: 'backdrop' } });
      await settle();
    }
    expect(named).toEqual(['Remove Carlos Ruiz', 'Remove Ana Gil']);
  });
});

// happy-dom lays nothing out, so the checkbox size and the focus ring are read from the stylesheet.
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const WEAK = stripComments([source, toolbarSource].map((input) => input.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '').join(' ')).replace(/\s+/g, ' ');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Body of the first rule whose selector list is exactly `selector`, and where it starts. */
function rule(selector: string, css: string): { body: string; at: number } {
  const found = new RegExp(`(?:^|[}{;])\\s*${escape(selector)}\\s*\\{([^}]*)\\}`).exec(css);
  if (!found) throw new Error(`no rule for «${selector}»`);
  return { body: found[1].trim(), at: found.index };
}

describe('the remaining table controls are Ionic too', () => {
  it('the numbered pages and clearing the selection are ion-buttons', async () => {
    const t = await fullTable();
    const pages = [...t.element.querySelectorAll('.data-table__pager-nav .data-table__page')];
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.every((page) => page.tagName.toLowerCase() === 'ion-button')).toBe(true);
    await ionChange(t.element.querySelector('tbody .data-table__row ion-checkbox')!, { checked: true });
    expect(t.element.querySelector('.data-table__selection-clear')?.tagName.toLowerCase()).toBe('ion-button');
  });

  it('the page-size control outside the toolbar is an ion-select', async () => {
    const t = mountTable({ rows: ROWS, columns: COLUMNS, columnPicker: false });
    await settle();
    expect(t.element.querySelector('.data-table__pager-size')?.tagName.toLowerCase()).toBe('ion-select');
  });
});

describe('the selection checkboxes are big enough to hit', () => {
  it('the box is 24×24 and its target is 44×44 at every width', () => {
    const checkbox = rule('.data-table ion-checkbox', WEAK).body;
    expect(checkbox).toMatch(/--size:\s*24px/);
    expect(checkbox).toMatch(/width:\s*44px/);
    expect(checkbox).toMatch(/height:\s*44px/);
    expect(checkbox).toMatch(/margin:\s*-10px/);
    expect(checkbox).toMatch(/display:\s*grid/);
    expect(checkbox).toMatch(/place-items:\s*center/);
  });
});

describe('the search box shows where the focus is', () => {
  const FOCUS = ':where(.data-table__search) ion-searchbar:focus-within, :where(.data-table__search) ion-searchbar.searchbar-has-focus';

  it('focused (with the keyboard or not), its field takes the accent ring of the theme', () => {
    expect(rule(FOCUS, WEAK).body).toMatch(/--box-shadow:\s*var\(--ep-ring-accent\)/);
  });

  it('after the borderless rule, which has the same weight and would otherwise switch it off', () => {
    const borderless = rule(':where(.data-table__search) ion-searchbar.ion-no-border', WEAK);
    expect(borderless.body).toMatch(/--box-shadow:\s*none/);
    expect(rule(FOCUS, WEAK).at).toBeGreaterThan(borderless.at);
  });
});

describe('by default, a row action is named with the row’s first column', () => {
  type Shop = { id: string; name: string };
  const SHOPS: Shop[] = [
    { id: '1', name: 'Bar La Plaza' },
    { id: '2', name: 'Café Sol' },
  ];
  const EDIT = { id: 'edit', label: 'Edit', icon: 'create-outline', showLabel: true };
  const DELETE = { id: 'delete', label: 'Delete', icon: 'trash-outline', menuOnly: true };
  const shops = async (props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') => {
    const base = { rows: SHOPS, columns: [{ key: 'name', label: 'Name' }], actions: [EDIT, DELETE], testid: 'shops' };
    const t = mountTable({ ...base, ...props }, { locale, attachTo: document.body });
    await settle();
    return t;
  };

  it('its button and its «⋮» item, reopened for another row, say the row; the text on screen stays short', async () => {
    const t = await shops();
    const buttons = ['1', '2'].map((id) => byTestId(t, `shops-row-${id}-edit`)[0]);
    expect(buttons.map(ariaLabel)).toEqual(['Edit: Bar La Plaza', 'Edit: Café Sol']);
    expect(buttons.map(text)).toEqual(['Edit', 'Edit']);
    const named: (string | null | undefined)[] = [];
    for (const id of ['1', '2']) {
      await click(byTestId(t, `shops-row-${id}-menu`)[0]);
      named.push(ariaLabel(byTestId(t, `shops-row-${id}-delete`)[0]));
      t.findComponent(PopoverStub).vm.$emit('willDismiss', { detail: { role: 'backdrop' } });
      await settle();
    }
    expect(named).toEqual(['Delete: Bar La Plaza', 'Delete: Café Sol']);
  });

  it('in the language of the page', async () => {
    document.documentElement.lang = 'es';
    try {
      const t = await shops({ actions: [{ ...EDIT, label: 'Editar' }, DELETE] }, 'es');
      expect(ariaLabel(byTestId(t, 'shops-row-2-edit')[0])).toBe('Editar: Café Sol');
    } finally {
      document.documentElement.lang = '';
    }
  });

  it('on a phone too', async () => {
    viewport(true);
    const t = await shops();
    expect(['1', '2'].map((id) => ariaLabel(byTestId(t, `shops-row-${id}-edit`)[0]))).toEqual(['Edit: Bar La Plaza', 'Edit: Café Sol']);
  });

  it('a row whose first column paints nothing keeps the short label as the name', async () => {
    const t = await shops({ rows: [{ id: '1', name: '' }] });
    expect(ariaLabel(byTestId(t, 'shops-row-1-edit')[0])).toBe('Edit');
  });

  it('a first column whose field is not text, a list of recipients, names nothing «[object Object]»', async () => {
    const t = await shops({ rows: [{ id: '1', name: [{ name: 'Ana', address: 'ana@example.com' }] }] });
    const edit = byTestId(t, 'shops-row-1-edit')[0];
    expect([ariaLabel(edit), edit.getAttribute('title')]).toEqual(['Edit', 'Edit']);
    expect(document.body.innerHTML).not.toContain('[object Object]');
  });
});
