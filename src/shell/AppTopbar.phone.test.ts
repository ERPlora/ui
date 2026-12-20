import { flushPromises, mount } from '@vue/test-utils';
import { type Component, defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IonModalStub } from '../components/FormModal/__tests__/ionModalStub';
import { unnamedButtons } from '../testing/a11y';
import { barOfWidth } from './__tests__/bar-width';
import { PopoverStub } from '../testing/ionic';
import { onPage } from './__tests__/on-page';
import AppTopbar from './AppTopbar.vue';
import { createShellI18n } from './i18n';
import { createShellSession, SESSION_KEY, type SessionMe } from './session';
import { SHELL_CONFIG_KEY, type ShellConfig } from './shell-config';
import { useTopbarMenu } from './topbar-menu';

// On a page 767 px wide or less (a phone) the end of the bar holds two buttons, the bell always one of them: «My apps», the
// project's piece (the assistant) and the view's actions go into one «⋮» when they do not fit beside it. The title
// keeps its centre.
/** A cashier of a hub with its point of sale on: one app in «My apps». */
const CASHIER: SessionMe = {
  user: { id: 'u2', label: 'Leo Martín' },
  permissions: [],
  menu: [{ id: 'sale', label: 'Sales', items: [{ path: '/sale', label: 'Sales', icon: 'ion:cart-outline' }] }],
  apps: [{ label: 'sale', state: 'on' }],
  language: 'en',
};

/** The project's piece, like the assistant: its sparkles in the bar, a labelled row in the menu. */
const Piece = defineComponent({
  setup() {
    const menu = useTopbarMenu();
    return () => h('button', { 'data-testid': 'project-topbar', 'aria-label': 'Assistant' }, menu ? 'Assistant' : '');
  },
});

/** An app's piece of the bar (a route marked `meta.topbar`), like the chat's button: an icon in the bar, a row in «⋮». */
function appPiece(testid: string, label: string): Component {
  return {
    setup() {
      const menu = useTopbarMenu();
      return () => h('button', { 'data-testid': testid, 'aria-label': label }, menu ? label : '');
    },
  };
}
const Chat = appPiece('app-chat', 'Chat');
const Other = appPiece('app-other', 'Other');

const bell = () => ({ notices: ref([]), failed: ref(false) });
const HUB: Partial<ShellConfig> = { home: true, sidebar: { groups: [] }, chrome: { topbar: Piece }, actionNotices: bell };
const SAAS: Partial<ShellConfig> = { chrome: { topbar: Piece }, actionNotices: bell };
const OF_THE_BAR = ['topbar-more', 'topbar-apps', 'project-topbar', 'app-chat', 'app-other', 'action-bell', 'edit', 'done'];

let router: Router;

beforeEach(async () => {
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' }, meta: { auth: true } }] });
  await router.push('/');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The width of a phone's bar, and of a desk's. */
const PHONE = 375;
const DESK = 1280;

let barWidth: ReturnType<typeof barOfWidth>;

/** The bar on a page as wide as `width`, in a window as wide as a tablet's. */
async function mountBar(width: number, config: Partial<ShellConfig>, { actions = [] as string[], locale = 'en' } = {}) {
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as MediaQueryList);
  barWidth = barOfWidth(width);
  const bar = mount(onPage(AppTopbar, { title: 'Home' }, { actions: () => actions.map((name) => h('button', { 'data-testid': name }, name)) }), {
    global: {
      plugins: [router, createShellI18n({ locale })],
      provide: {
        [SHELL_CONFIG_KEY as symbol]: { homePath: '/', ...config },
        [SESSION_KEY as symbol]: createShellSession(ref(CASHIER), ref('live')),
      },
      stubs: { IonModal: IonModalStub, IonPopover: PopoverStub },
    },
  });
  await flushPromises();
  return bar;
}

type Bar = Awaited<ReturnType<typeof mountBar>>;
/** The buttons at the end of the bar itself, in order (not those listed in «⋮»). */
const inBar = (bar: Bar) =>
  bar
    .get('ion-buttons[slot="end"]')
    .findAll(OF_THE_BAR.map((id) => `[data-testid="${id}"]`).join(', '))
    .filter((button) => !button.element.closest('[data-stub="ion-popover"]'))
    .map((button) => button.attributes('data-testid'));
const menu = (bar: Bar) => bar.find('[data-testid="topbar-more-menu"]');

async function openMore(bar: Bar) {
  await bar.get('[data-testid="topbar-more"]').trigger('click');
  return menu(bar);
}

describe('AppTopbar on a phone: two buttons at the end of the bar, the bell always one of them', () => {
  it('the hub: «My apps» and its piece go into «⋮», and the bell stays after it', async () => {
    const bar = await mountBar(PHONE, HUB);
    expect(inBar(bar)).toEqual(['topbar-more', 'action-bell']);
    expect(unnamedButtons(bar.element)).toEqual([]);
  });

  it('«⋮» lists the view actions, «My apps» and the piece, each a row with its label', async () => {
    const bar = await mountBar(PHONE, HUB, { actions: ['edit'] });
    expect(inBar(bar)).toEqual(['topbar-more', 'action-bell']);
    const rows = await openMore(bar);
    expect(rows.findAll('[data-testid]').map((row) => row.attributes('data-testid'))).toEqual([
      'edit',
      'topbar-more-apps',
      'project-topbar',
    ]);
    expect(rows.get('[data-testid="topbar-more-apps"]').text()).toBe('My apps');
    expect(rows.get('[data-testid="project-topbar"]').text()).toBe('Assistant');
    const es = await openMore(await mountBar(PHONE, HUB, { locale: 'es' }));
    expect(es.get('[data-testid="topbar-more-apps"]').text()).toBe('Mis apps');
  });

  it('«My apps» in «⋮» opens the apps sheet once the menu has gone', async () => {
    const bar = await mountBar(PHONE, HUB);
    await (await openMore(bar)).get('[data-testid="topbar-more-apps"]').trigger('click');
    expect(menu(bar).exists()).toBe(false);
    expect(bar.find('[data-testid="apps-launcher-app"]').exists()).toBe(false);
    bar.getComponent(PopoverStub).vm.$emit('didDismiss');
    await flushPromises();
    expect(bar.get('[data-testid="apps-launcher-app"]').text()).toContain('Sales');
  });

  it('the hub without the bell keeps «My apps» and its piece in the bar: two buttons fit', async () => {
    expect(inBar(await mountBar(PHONE, { ...HUB, actionNotices: undefined }))).toEqual(['topbar-apps', 'project-topbar']);
  });

  it('the SaaS (no side menu): its piece and the bell fit, and nothing folds', async () => {
    expect(inBar(await mountBar(PHONE, SAAS))).toEqual(['project-topbar', 'action-bell']);
  });

  it('the SaaS with an action of the view: the action and the piece go into «⋮», the bell stays', async () => {
    const bar = await mountBar(PHONE, SAAS, { actions: ['edit'] });
    expect(inBar(bar)).toEqual(['topbar-more', 'action-bell']);
    expect((await openMore(bar)).findAll('[data-testid]').map((row) => row.attributes('data-testid'))).toEqual([
      'edit',
      'project-topbar',
    ]);
  });

  // With «⋮», the help a project adds beside the bell and the bell's pill, «Automatizaciones» read «Automatizaci…» at
  // 375 px: on a phone the bell takes the room of one button, its count a badge on its corner.
  it('the bell takes the room of one button on a phone, and is its pill wider', async () => {
    expect((await mountBar(PHONE, HUB)).get('[data-testid="action-bell"]').classes()).toContain('is-compact');
    expect((await mountBar(PHONE, SAAS)).get('[data-testid="action-bell"]').classes()).toContain('is-compact');
    expect((await mountBar(DESK, HUB)).get('[data-testid="action-bell"]').classes()).not.toContain('is-compact');
  });

  it('wider than a phone, all of it stays in the bar: the actions, «My apps», the piece and the bell', async () => {
    const bar = await mountBar(DESK, HUB, { actions: ['edit', 'done'] });
    expect(inBar(bar)).toEqual(['edit', 'done', 'topbar-apps', 'project-topbar', 'action-bell']);
    expect(bar.get('[data-testid="project-topbar"]').text()).toBe('');
  });
});

// Beside the assistant's panel, docked from 768 px, the bar of an 820 px tablet is about 460 px wide and held the back
// arrow, the menu, the title, the view's actions, «My apps», the piece and the bell: «Nuevo presupuesto» read «Nu e…».
describe('AppTopbar folds by the width of its page, not the window', () => {
  it('on a page 460 px wide in an 820 px window its end folds into «⋮» beside the bell', async () => {
    const bar = await mountBar(460, HUB, { actions: ['edit', 'done'] });
    expect(inBar(bar)).toEqual(['topbar-more', 'action-bell']);
    expect(bar.get('[data-testid="action-bell"]').classes()).toContain('is-compact');
  });

  it('a page hidden under the next one (no width) keeps its bar as it was', async () => {
    const bar = await mountBar(DESK, HUB, { actions: ['edit', 'done'] });
    barWidth.resize(0);
    await flushPromises();
    expect(inBar(bar)).toEqual(['edit', 'done', 'topbar-apps', 'project-topbar', 'action-bell']);
  });
});

// An app puts its own button in the bar (the chat's) with a route marked `meta.topbar`: the shell only mounts it, beside
// the project's piece and before the bell, and on a narrow page it goes into «⋮» with the rest.
describe("AppTopbar: the apps' pieces of the bar", () => {
  it("wider than a phone they follow the project's piece, in the order of the routes, and the bell ends the bar", async () => {
    const bar = await mountBar(DESK, { ...HUB, topbars: [Chat, Other] }, { actions: ['edit'] });
    expect(inBar(bar)).toEqual(['edit', 'topbar-apps', 'project-topbar', 'app-chat', 'app-other', 'action-bell']);
    expect(bar.get('[data-testid="app-chat"]').text()).toBe('');
  });

  it("on a phone they go into «⋮» after the project's piece, each a row with its label, and the bell stays", async () => {
    const bar = await mountBar(PHONE, { ...HUB, topbars: [Chat] });
    expect(inBar(bar)).toEqual(['topbar-more', 'action-bell']);
    expect((await openMore(bar)).findAll('[data-testid]').map((row) => row.attributes('data-testid'))).toEqual([
      'topbar-more-apps',
      'project-topbar',
      'app-chat',
    ]);
    expect(menu(bar).get('[data-testid="app-chat"]').text()).toBe('Chat');
  });

  it("each one takes the room of a button: the SaaS's piece, an app's piece and the bell fold on a phone", async () => {
    const bar = await mountBar(PHONE, { ...SAAS, topbars: [Chat] });
    expect(inBar(bar)).toEqual(['topbar-more', 'action-bell']);
    expect((await openMore(bar)).findAll('[data-testid]').map((row) => row.attributes('data-testid'))).toEqual([
      'project-topbar',
      'app-chat',
    ]);
  });

  it("an app's piece alone fits beside the bell on a phone", async () => {
    expect(inBar(await mountBar(PHONE, { actionNotices: bell, topbars: [Chat] }))).toEqual(['app-chat', 'action-bell']);
  });
});

// Wider than a phone a long title can still have too little room beside actions with words: Tariffs › a tariff, on a
// tablet held upright (800 px), read «ZZA1…» over «Terra…» beside «Edit», «Make general» and «Deactivate». Then the
// view's actions alone fold into «⋮»; «My apps», the project's piece and the bell stay where they are.
describe('AppTopbar wider than a phone: the view’s actions fold into «⋮» while they leave the title cut', () => {
  const TABLET = 800;
  /** The bar's width, and whether its title runs past its two lines, as the browser would lay them out. */
  let toolbarPx = TABLET;
  let cut = true;

  beforeEach(() => {
    toolbarPx = TABLET;
    cut = true;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.localName === 'ion-toolbar' ? toolbarPx : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('topbar-title') && cut ? 61 : 0;
    });
  });

  it('a tablet held upright: «⋮» takes the view’s actions, and «My apps», the piece and the bell stay', async () => {
    const bar = await mountBar(TABLET, HUB, { actions: ['edit', 'done'] });
    expect(inBar(bar)).toEqual(['topbar-more', 'topbar-apps', 'project-topbar', 'action-bell']);
    expect((await openMore(bar)).findAll('[data-testid]').map((row) => row.attributes('data-testid'))).toEqual(['edit', 'done']);
  });

  it('with room for the title, the actions stay in the bar', async () => {
    cut = false;
    expect(inBar(await mountBar(TABLET, HUB, { actions: ['edit', 'done'] }))).toEqual(['edit', 'done', 'topbar-apps', 'project-topbar', 'action-bell']);
  });

  it('turned sideways, wider than where they folded, they come back to the bar once the title has room', async () => {
    const bar = await mountBar(TABLET, HUB, { actions: ['edit', 'done'] });
    cut = false;
    toolbarPx = DESK;
    barWidth.resize(DESK);
    await flushPromises();
    expect(inBar(bar)).toEqual(['edit', 'done', 'topbar-apps', 'project-topbar', 'action-bell']);
  });

  it('a screen with no actions of its own shows no «⋮», whatever its title', async () => {
    expect(inBar(await mountBar(TABLET, HUB))).toEqual(['topbar-apps', 'project-topbar', 'action-bell']);
  });
});
