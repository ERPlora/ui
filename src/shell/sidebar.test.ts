import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NOT_FOUND_ROUTE, NOT_IN_APP_ROUTE } from './router';
import { railCollapsed, type ShellSidebarItem, sidebarGroups } from './sidebar';

const page = { template: '<div />' };

const item = (id: string, to: string): ShellSidebarItem => ({ id, labelKey: `nav.${id}`, icon: 'ion:home-outline', to });

let router: Router;

beforeEach(() => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/employees', component: page },
      { path: '/employees/:id', component: page },
      { path: '/settings', component: page },
      NOT_FOUND_ROUTE,
      NOT_IN_APP_ROUTE,
    ],
  });
});

afterEach(() => {
  railCollapsed.value = false;
});

describe('sidebarGroups', () => {
  it('keeps an entry whose route is registered and drops one that would land on the 404', () => {
    const groups = sidebarGroups(router, {
      groups: [
        [item('home', '/'), item('employees', '/employees'), item('files', '/files')],
        [item('billing', '/billing'), item('settings', '/settings')],
      ],
    });
    expect(groups).toEqual([
      [item('home', '/'), item('employees', '/employees')],
      [item('settings', '/settings')],
    ]);
  });

  it('drops a group left without entries, so no divider stands alone', () => {
    const groups = sidebarGroups(router, {
      groups: [[item('home', '/')], [item('billing', '/billing'), item('system', '/system')], [item('settings', '/settings')]],
    });
    expect(groups).toEqual([[item('home', '/')], [item('settings', '/settings')]]);
  });

  it('without the 404 catch-all, an address no route matches is no destination either', () => {
    const bare = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: page }] });
    expect(sidebarGroups(bare, { groups: [[item('home', '/'), item('files', '/files')]] })).toEqual([[item('home', '/')]]);
  });

  it('is empty when no entry has a screen', () => {
    expect(sidebarGroups(router, { groups: [[item('files', '/files')], [item('system', '/system')]] })).toEqual([]);
  });

  it('drops an entry its predicate hides, and a group left without entries', () => {
    const hidden = new Set(['employees', 'settings']);
    const groups = sidebarGroups(
      router,
      { groups: [[item('home', '/'), item('employees', '/employees')], [item('settings', '/settings')]] },
      (entry) => !hidden.has(entry.id),
    );
    expect(groups).toEqual([[item('home', '/')]]);
  });
});

describe('railCollapsed', () => {
  const SETTING = 'erplora.device.side-menu';

  /** The module as a page load gets it, reading what this device remembers. */
  async function loadedRail(): Promise<typeof railCollapsed> {
    vi.resetModules();
    return (await import('./sidebar')).railCollapsed;
  }

  /** What this device keeps, by name: Node defines its own `localStorage`, which keeps nothing without a file. */
  let kept: Map<string, string>;

  beforeEach(() => {
    kept = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts folded to its icons on a device that remembers nothing', async () => {
    expect((await loadedRail()).value).toBe(true);
  });

  it('starts open on a device where it was left open, and folded where it was left folded', async () => {
    kept.set(SETTING, 'open');
    expect((await loadedRail()).value).toBe(false);
    kept.set(SETTING, 'folded');
    expect((await loadedRail()).value).toBe(true);
  });

  it('remembers on this device each time it is opened or folded', async () => {
    const rail = await loadedRail();
    rail.value = false;
    expect(kept.get(SETTING)).toBe('open');
    rail.value = true;
    expect(kept.get(SETTING)).toBe('folded');
  });

  it('still opens and folds on a device that keeps nothing', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    const rail = await loadedRail();
    expect(rail.value).toBe(true);
    rail.value = false;
    expect(rail.value).toBe(false);
  });
});
