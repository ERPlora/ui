import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createCommentVNode, defineComponent, h, ref } from 'vue';
import { parse } from 'vue/compiler-sfc';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { unnamedButtons, unnamedIcons } from '../testing/a11y';
import { barOfWidth } from './__tests__/bar-width';
import { HUB_CONFIG, HUB_ME } from './__tests__/hub-topbar';
import { PopoverStub } from '../testing/ionic';
import { onPage } from './__tests__/on-page';
import AppTopbar from './AppTopbar.vue';
import { IonModalStub } from '../components/FormModal/__tests__/ionModalStub';
import HubIcon from './HubIcon.vue';
import { createShellI18n } from './i18n';
import { createShellSession, SESSION_KEY, type SessionMe } from './session';
import { SHELL_CONFIG_KEY } from './shell-config';
import { railCollapsed } from './sidebar';
import UserMenuPopover from './UserMenuPopover.vue';

let router: Router;

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/demo/items', component: { template: '<div />' } },
    ],
  });
  await router.push('/');
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '');
});

/** Whether the bar shows its menu button: it is always there, hidden (`display: none`) where there is no menu. */
const menuButtonSeen = (bar: VueWrapper) => (bar.get('ion-menu-button').element as HTMLElement).style.display !== 'none';

function mountTopbar(props: Record<string, unknown>, locale = 'en', slots = {}) {
  return mount(AppTopbar, {
    props: { title: 'Items', ...props },
    slots,
    global: { plugins: [router, createShellI18n({ locale })] },
  });
}

describe('AppTopbar', () => {
  it('is the flat shell header with the screen title as its level-1 heading', () => {
    const wrapper = mountTopbar({});
    expect(wrapper.get('ion-header').classes()).toEqual(expect.arrayContaining(['ion-no-border', 'app-topbar']));
    const title = wrapper.get('ion-title');
    expect(title.text()).toBe('Items');
    expect(title.attributes('role')).toBe('heading');
    expect(title.attributes('aria-level')).toBe('1');
  });

  it('says the section after the title, muted, inside the same heading («Billing · Invoices»)', () => {
    const title = mountTopbar({ title: 'Billing', section: 'Invoices' }).get('ion-title');
    const section = title.get('.topbar-section');
    expect(section.text()).toBe('Invoices');
    expect(title.text().replace(/\s+/g, ' ')).toBe('Billing Invoices');
    expect(mountTopbar({ title: 'Billing' }).find('.topbar-section').exists()).toBe(false);
  });

  it('holds the whole title, with its section, in its tooltip: past two lines the bar ends it in «…»', () => {
    // As it reads: the bar's stylesheet puts «· » before the section.
    expect(mountTopbar({ title: 'Billing', section: 'Invoices' }).get('ion-title').attributes('title')).toBe('Billing · Invoices');
    expect(mountTopbar({ title: 'Billing' }).get('ion-title').attributes('title')).toBe('Billing');
  });

  it('drops the heading role when the view paints its own <h1>', () => {
    const title = mountTopbar({ titleIsHeading: false }).get('ion-title');
    expect(title.attributes('role')).toBeUndefined();
    expect(title.attributes('aria-level')).toBeUndefined();
  });

  it('hides the menu button where there is no side menu: nobody signed in (useChromeVisible)', () => {
    expect(menuButtonSeen(mountTopbar({}))).toBe(false);
  });

  it('has no back button when backHref is empty', () => {
    expect(mountTopbar({ backHref: '' }).find('[data-testid="topbar-back"]').exists()).toBe(false);
  });

  it('has no back button on a top-level screen', () => {
    expect(mountTopbar({}).find('[data-testid="topbar-back"]').exists()).toBe(false);
  });

  it('back button: named, and nothing in the bar goes unnamed (where it goes and how: AppTopbar.back.test.ts)', () => {
    const wrapper = mountTopbar({ backHref: '/demo/items' });
    expect(wrapper.get('[data-testid="topbar-back"]').attributes('aria-label')).toBe('Back');
    expect(unnamedIcons(wrapper.element)).toEqual([]);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
  });

  it('renders the view actions at the end of the toolbar', () => {
    const wrapper = mountTopbar({}, 'en', { actions: '<button class="new-item">New</button>' });
    expect(wrapper.find('ion-buttons[slot="end"] .new-item').exists()).toBe(true);
  });
});

// At 390 px a long title can cover the menu button and the actions: in ios Ionic lays the title
// `position: absolute` across the whole toolbar and keeps it off the buttons
// with `padding: 0 90px`, which Tailwind's preflight wipes. Layout is not computed under happy-dom,
// so these check the component's own (scoped) rules and that they reach the rendered elements.
describe('AppTopbar: a long title never covers the buttons', () => {
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'AppTopbar.vue'), 'utf8');
  const styles = parse(source).descriptor.styles;
  const css = styles
    .map((style) => style.content)
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  /** Declarations of `selector` in the component's styles, whitespace-normalised. */
  function declarations(selector: string): string {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
    const block = new RegExp(`(?:^|[},])\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    return block.replace(/\s+/g, ' ').trim();
  }

  it('puts the ios title back in the toolbar row, between the start and end buttons', () => {
    // Its own `.toolbar-title` already cuts with an ellipsis (nowrap + hidden + text-overflow):
    // inside the row, the room left between the buttons is all it gets.
    expect(declarations('.app-topbar ion-title.ios')).toContain('position: relative;');
    expect(declarations('.app-topbar ion-title.ios')).toContain('padding-inline: 4px;');
  });

  it('gives both button groups the same share of the row, so the title stays centred while it fits', () => {
    const buttons = declarations('.app-topbar ion-toolbar.ios > ion-buttons');
    expect(buttons).toContain('flex: 1 1 0;');
    // Never squeezed: a long title gives way, the buttons keep their labels on one line.
    expect(buttons).toContain('min-width: max-content;');
    expect(declarations(".app-topbar ion-toolbar.ios > ion-buttons[slot='end']")).toContain(
      'justify-content: flex-end;',
    );
  });

  it('at every width the title takes what its text needs and both groups the rest alike: centred while it fits', () => {
    // Three thirds left the title 127 px at 390 and cut «Configuración de VeriFactu · Configuración» at 820 and 1280
    // with room to spare beside the buttons; groups of a fixed width put it off centre beside the bell's pill.
    expect(declarations('.app-topbar ion-toolbar.ios::part(content)')).toBe('flex: 0 1 auto;');
    expect(css).not.toMatch(/@media/);
  });

  it('takes a title longer than the room between the buttons on to a second line, then «…»', () => {
    // On a phone «Vista previa de la página de reservas» needs 291 px and the buttons leave it 174: on one line it
    // could not be read. Up to two lines fit in the bar's 44 px; a longer one keeps its tooltip.
    const lines = declarations('.topbar-title');
    for (const rule of ['display: -webkit-box;', '-webkit-box-orient: vertical;', '-webkit-line-clamp: 2;', 'overflow: hidden;', 'white-space: normal;']) {
      expect(lines).toContain(rule);
    }
    expect(mountTopbar({ title: 'Billing', section: 'Invoices' }).get('ion-title > .topbar-title').text().replace(/\s+/g, ' ')).toBe('Billing Invoices');
  });

  it('breaks the title between words only: a word wider than its room ends in «…», never on two lines', () => {
    // Ionic's `body` breaks a long word anywhere: on a phone «Automatizaciones» read «Automatizacion» over «es».
    const lines = declarations('.topbar-title');
    for (const rule of ['overflow-wrap: normal;', 'word-break: normal;', 'text-overflow: ellipsis;']) {
      expect(lines).toContain(rule);
    }
  });

  it('scopes the rules to this component, and they reach the rendered title and button groups', () => {
    expect(styles.length).toBeGreaterThan(0);
    expect(styles.every((style) => style.scoped)).toBe(true);
    const wrapper = mountTopbar({ title: 'A very long item name that does not fit on a phone at all' });
    const scope = (element: Element) => element.getAttributeNames().filter((name) => name.startsWith('data-v-'));
    const [id] = scope(wrapper.get('ion-header').element);
    expect(id).toBeDefined();
    expect(scope(wrapper.get('ion-title').element)).toContain(id);
    for (const group of wrapper.findAll('ion-buttons')) expect(scope(group.element)).toContain(id);
  });
});

// The topbar with the hub's sidebar: Back on every screen but Home (AppTopbar.back.test.ts), the drawer button below
// lg, the rail toggle from lg, the title centred and, at the end, the view's actions and «My apps». The person lives
// at the top of the side menu, not in the bar.
describe("AppTopbar with the hub's sidebar", () => {
  const ME = HUB_ME;
  const HUB = HUB_CONFIG;

  let hubRouter: Router;

  beforeEach(async () => {
    hubRouter = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' }, meta: { auth: true } },
        { path: '/demo/items', component: { template: '<div />' }, meta: { auth: true } },
        { path: '/demo/items/:id', component: { template: '<div />' }, meta: { auth: true } },
        { path: '/welcome', component: { template: '<div />' }, meta: { auth: true, chrome: false } },
      ],
    });
    await hubRouter.push('/demo/items');
  });

  afterEach(() => {
    railCollapsed.value = false;
  });

  function mountHubTopbar(
    props: Record<string, unknown> = {},
    {
      locale = 'en',
      me = ME as SessionMe | null,
      config = HUB,
      slots = {},
      attachTo = undefined as HTMLElement | undefined,
      i18n = createShellI18n({ locale }),
    } = {},
  ) {
    return mount(AppTopbar, {
      props: { title: 'Items', ...props },
      slots,
      attachTo,
      global: {
        plugins: [hubRouter, i18n],
        provide: {
          [SHELL_CONFIG_KEY as symbol]: { homePath: '/', ...config },
          [SESSION_KEY as symbol]: createShellSession(ref(me ?? undefined), ref('live')),
        },
        stubs: { IonModal: IonModalStub, IonPopover: PopoverStub },
      },
    });
  }

  /** What the start group holds, in order: Back, the menu button and the rail toggle. */
  const startOrder = (wrapper: ReturnType<typeof mountHubTopbar>) =>
    wrapper
      .get('ion-buttons[slot="start"]')
      .findAll('ion-menu-button, [data-testid="topbar-back"], [data-testid="topbar-rail"]')
      .map((el) => el.attributes('data-testid') ?? 'menu');
  const end = (wrapper: ReturnType<typeof mountHubTopbar>) => wrapper.get('ion-buttons[slot="end"]');

  it('with the side menu, its button is always there (auto-hide off), labelled in the user language', () => {
    const en = mountHubTopbar().get('ion-buttons[slot="start"] ion-menu-button');
    expect(menuButtonSeen(mountHubTopbar())).toBe(true);
    expect(en.classes()).toContain('menu-toggle');
    expect((en.element as HTMLElement & { autoHide?: boolean }).autoHide).toBe(false);
    expect(en.attributes('aria-label')).toBe('Open menu');
  });

  it('on a screen of a module: Back at the left end, then the drawer button and the rail toggle', () => {
    expect(startOrder(mountHubTopbar())).toEqual(['topbar-back', 'menu', 'topbar-rail']);
  });

  it('no Back on Home', async () => {
    await hubRouter.push('/');
    expect(startOrder(mountHubTopbar({ title: 'Home' }))).toEqual(['menu', 'topbar-rail']);
  });

  it('the rail toggle folds the pinned menu to its icons and opens it again, saying which', async () => {
    const wrapper = mountHubTopbar();
    const rail = wrapper.get('[data-testid="topbar-rail"]');
    expect(rail.classes()).toContain('rail-toggle');
    expect(rail.getComponent(HubIcon).props('name')).toBe('lucide:panel-left');
    const said = () => ['aria-label', 'title', 'aria-expanded'].map((name) => rail.attributes(name));
    expect(said()).toEqual(['Collapse menu', 'Collapse menu', 'true']);
    await rail.trigger('click');
    expect(railCollapsed.value).toBe(true);
    expect(said()).toEqual(['Expand menu', 'Expand menu', 'false']);
    await rail.trigger('click');
    expect(railCollapsed.value).toBe(false);
    expect(rail.attributes('aria-label')).toBe('Collapse menu');
  });

  it('a screen reader hears whether the rail toggle has the menu open: its state reaches the button Ionic draws inside', async () => {
    const wrapper = mountHubTopbar({}, { attachTo: document.body });
    const rail = wrapper.get('[data-testid="topbar-rail"]');
    const native = () => rail.element.shadowRoot?.querySelector('button');
    await vi.waitFor(() => expect(native()?.getAttribute('aria-expanded')).toBe('true'));

    await rail.trigger('click');
    await vi.waitFor(() => expect(native()?.getAttribute('aria-expanded')).toBe('false'));
    await rail.trigger('click');
    await vi.waitFor(() => expect(native()?.getAttribute('aria-expanded')).toBe('true'));
    wrapper.unmount();
  });

  it('a screen reader hears Back and the menu button in the language of now, also when it arrives after Ionic drew them', async () => {
    const i18n = createShellI18n({ locale: 'en' });
    const wrapper = mountHubTopbar({}, { attachTo: document.body, i18n });
    const native = (selector: string) => wrapper.get(selector).element.shadowRoot?.querySelector('button');
    const heard = () => ['[data-testid="topbar-back"]', 'ion-menu-button'].map((selector) => native(selector)?.getAttribute('aria-label'));
    await vi.waitFor(() => expect(heard()).toEqual(['Back', 'Open menu']));

    i18n.global.locale.value = 'es';
    await vi.waitFor(() => expect(heard()).toEqual(['Atrás', 'Abrir menú']));
    wrapper.unmount();
  });

  it('at the end, the view actions and then the apps; no avatar: the person is in the side menu', () => {
    const wrapper = mountHubTopbar({}, { slots: { actions: '<button class="new-item">New</button>' } });
    const order = end(wrapper)
      .findAll('.new-item, [data-testid="topbar-apps"]')
      .map((el) => el.attributes('data-testid') ?? 'actions');
    expect(order).toEqual(['actions', 'topbar-apps']);
    expect(wrapper.find('[data-testid="topbar-user"]').exists()).toBe(false);
    expect(wrapper.findComponent(UserMenuPopover).exists()).toBe(false);
  });

  it('names every button in the user language; nothing in the bar goes unnamed', async () => {
    await hubRouter.push('/demo/items/1');
    const wrapper = mountHubTopbar({ backHref: '/demo/items' });
    expect(wrapper.get('[data-testid="topbar-apps"]').attributes('aria-label')).toBe('My apps');
    expect(unnamedIcons(wrapper.element)).toEqual([]);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    const es = mountHubTopbar({ backHref: '/demo/items' }, { locale: 'es' });
    expect(es.get('ion-menu-button').attributes('aria-label')).toBe('Abrir menú');
    expect(es.get('[data-testid="topbar-back"]').attributes('aria-label')).toBe('Atrás');
    expect(es.get('[data-testid="topbar-rail"]').attributes('aria-label')).toBe('Colapsar menú');
    expect(es.get('[data-testid="topbar-apps"]').attributes('aria-label')).toBe('Mis apps');
  });

  // A screen that asks for credentials, or paints its own frame, shows none of the authenticated chrome: no apps,
  // and no rail nor button of a menu that is not there (useChromeVisible): a customer's public page has none.
  it('without a person signed in, or on a screen with its own frame, no apps, no rail toggle, no menu button seen', async () => {
    const anonymous = mountHubTopbar({}, { me: null });
    expect(anonymous.find('[data-testid="topbar-apps"]').exists()).toBe(false);
    expect(anonymous.find('[data-testid="topbar-rail"]').exists()).toBe(false);
    expect(menuButtonSeen(anonymous)).toBe(false);
    await hubRouter.push('/welcome');
    const framed = mountHubTopbar();
    expect(framed.find('[data-testid="topbar-apps"]').exists()).toBe(false);
    expect(framed.find('[data-testid="topbar-rail"]').exists()).toBe(false);
    expect(menuButtonSeen(framed)).toBe(false);
  });

  // The project's piece of the bar (the assistant) comes after «My apps»; it is authenticated chrome like the apps
  // (useChromeVisible).
  const Bell = defineComponent({ name: 'ProjectPiece', render: () => h('button', { 'data-testid': 'bell', 'aria-label': 'Bell' }) });

  it("ends with the project's piece of the bar, after the view actions and «My apps»", () => {
    const wrapper = mountHubTopbar(
      {},
      { config: { ...HUB, chrome: { topbar: Bell } }, slots: { actions: '<button class="new-item">New</button>' } },
    );
    const order = end(wrapper)
      .findAll('.new-item, [data-testid="topbar-apps"], [data-testid="bell"]')
      .map((el) => el.attributes('data-testid') ?? 'actions');
    expect(order).toEqual(['actions', 'topbar-apps', 'bell']);
  });

  it("mounts the project's piece of the bar only behind a session, never on a screen with its own frame", async () => {
    const config = { ...HUB, chrome: { topbar: Bell } };
    expect(mountHubTopbar({}, { config, me: null }).findComponent(Bell).exists()).toBe(false);
    await hubRouter.push('/welcome');
    expect(mountHubTopbar({}, { config }).findComponent(Bell).exists()).toBe(false);
  });

  it("mounts the apps' pieces of the bar behind the same gate as the project's", async () => {
    const config = { ...HUB, topbars: [Bell] };
    expect(mountHubTopbar({}, { config }).findComponent(Bell).exists()).toBe(true);
    expect(mountHubTopbar({}, { config, me: null }).findComponent(Bell).exists()).toBe(false);
    await hubRouter.push('/welcome');
    expect(mountHubTopbar({}, { config }).findComponent(Bell).exists()).toBe(false);
  });

  it("mounts it on any authenticated screen, with or without the hub's sidebar", () => {
    expect(mountHubTopbar({}, { config: { homePath: '/', chrome: { topbar: Bell } } }).findComponent(Bell).exists()).toBe(
      true,
    );
  });

  // The SaaS stays as it is: the menu button, Back only on a detail, and neither apps nor rail.
  it('the SaaS (no sidebar), signed in on an authenticated screen: only the menu button', () => {
    const wrapper = mountHubTopbar({}, { config: { homePath: '/' } });
    expect(startOrder(wrapper)).toEqual(['menu']);
    expect(wrapper.find('[data-testid="topbar-apps"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="topbar-user"]').exists()).toBe(false);
  });

  // On a phone (ios) the icons must not cover the title: every button of the bar lives in one of
  // the two `ion-buttons` groups the scoped rules size (see «a long title never covers the buttons»),
  // so the title keeps the room between them and is cut with «…» instead.
  it('every button sits in a scoped button group, so none of them covers the title', async () => {
    await hubRouter.push('/demo/items/1');
    const wrapper = mountHubTopbar({ backHref: '/demo/items' }, { slots: { actions: '<button class="new-item">New</button>' } });
    const scope = (element: Element) => element.getAttributeNames().filter((name) => name.startsWith('data-v-'));
    const [id] = scope(wrapper.get('ion-header').element);
    for (const testid of ['topbar-back', 'topbar-rail', 'topbar-apps']) {
      const group = wrapper.get(`[data-testid="${testid}"]`).element.closest('ion-buttons');
      expect(group, testid).not.toBeNull();
      expect(scope(group as Element)).toContain(id);
    }
  });
});

// Three text actions in the bar leave a detail's title as «Flo…» at 390 px, so on a page 767 px wide or less two
// or more actions of the view fold into «⋮» («More actions»), which lists them in a popover, as
// Material's top app bar, Apple's navigation bars and Polaris' page header do; one action, or a wider
// page, keeps them in the bar.
describe('AppTopbar: on a narrow page, two or more actions fold into «More actions» (⋮)', () => {
  const PHONE = 375;
  const DESK = 1280;

  const ran: string[] = [];
  /** The view's actions, as a page passes them; one hidden by its `v-if` (a comment node). */
  const actions = (...names: string[]) => () => [
    ...names.map((name) => h('button', { 'data-testid': name, onClick: () => ran.push(name) }, name)),
    createCommentVNode('v-if'),
  ];

  let barWidth: ReturnType<typeof barOfWidth>;

  /** The bar on a page laid out `width` px wide. */
  async function mountBar(slot: () => unknown[], width: number, locale = 'en') {
    barWidth = barOfWidth(width);
    const wrapper = mount(onPage(AppTopbar, { title: 'Table 4', backHref: '/demo/items' }, { actions: slot }), {
      global: { plugins: [router, createShellI18n({ locale })], stubs: { IonPopover: PopoverStub } },
    });
    await flushPromises();
    return wrapper;
  }

  beforeEach(() => {
    ran.length = 0;
  });

  afterEach(() => vi.unstubAllGlobals());

  it('on a phone-wide page, three actions leave the bar for «⋮», named in the user language', async () => {
    const wrapper = await mountBar(actions('edit', 'done', 'delete'), PHONE);
    const more = wrapper.get('ion-buttons[slot="end"] [data-testid="topbar-more"]');
    expect(more.attributes('aria-label')).toBe('More actions');
    expect(more.attributes('aria-haspopup')).toBe('true');
    for (const name of ['edit', 'done', 'delete']) expect(wrapper.find(`[data-testid="${name}"]`).exists(), name).toBe(false);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    const es = await mountBar(actions('edit', 'done'), PHONE, 'es');
    expect(es.get('[data-testid="topbar-more"]').attributes('aria-label')).toBe('Más acciones');
  });

  it('«⋮» opens them in a popover, in their order; choosing one runs it and closes the popover', async () => {
    const wrapper = await mountBar(actions('edit', 'done', 'delete'), PHONE);
    await wrapper.get('[data-testid="topbar-more"]').trigger('click');
    const menu = wrapper.get('[data-testid="topbar-more-menu"]');
    // A button group, as in the bar: Ionic paints its buttons clear (a menu), not as solid blocks.
    expect(menu.element.tagName).toBe('ION-BUTTONS');
    expect(menu.findAll('button').map((button) => button.attributes('data-testid'))).toEqual(['edit', 'done', 'delete']);
    expect(wrapper.get('[data-testid="topbar-more"]').attributes('aria-expanded')).toBe('true');
    await menu.get('[data-testid="done"]').trigger('click');
    expect(ran).toEqual(['done']);
    expect(wrapper.find('[data-testid="topbar-more-menu"]').exists()).toBe(false);
  });

  it('on a phone-wide page, a single action stays in the bar (a hidden one does not count)', async () => {
    const wrapper = await mountBar(actions('edit'), PHONE);
    expect(wrapper.find('ion-buttons[slot="end"] [data-testid="edit"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="topbar-more"]').exists()).toBe(false);
  });

  it('on a wider page, every action stays in the bar', async () => {
    const wrapper = await mountBar(actions('edit', 'done', 'delete'), DESK);
    for (const name of ['edit', 'done', 'delete']) {
      expect(wrapper.find(`ion-buttons[slot="end"] [data-testid="${name}"]`).exists(), name).toBe(true);
    }
    expect(wrapper.find('[data-testid="topbar-more"]').exists()).toBe(false);
  });

  it('follows its page: narrowing to 767 px folds them, widening to 768 px unfolds them', async () => {
    const wrapper = await mountBar(actions('edit', 'done'), DESK);
    barWidth.resize(767);
    await flushPromises();
    expect(wrapper.find('[data-testid="topbar-more"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="edit"]').exists()).toBe(false);
    barWidth.resize(768);
    await flushPromises();
    expect(wrapper.find('[data-testid="topbar-more"]').exists()).toBe(false);
    expect(wrapper.find('ion-buttons[slot="end"] [data-testid="edit"]').exists()).toBe(true);
  });

  it('stops measuring itself when it leaves: a bar that is gone never folds or unfolds again', async () => {
    const wrapper = await mountBar(actions('edit', 'done'), DESK);
    // Its page, and its title with its toolbar.
    expect(barWidth.observed()).toBe(3);
    wrapper.unmount();
    expect(barWidth.observed()).toBe(0);
  });
});
