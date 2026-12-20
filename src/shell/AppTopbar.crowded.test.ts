import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IonModalStub } from '../components/FormModal/__tests__/ionModalStub';
import { PopoverStub } from '../testing/ionic';
import { barOfWidth } from './__tests__/bar-width';
import { onPage } from './__tests__/on-page';
import AppTopbar from './AppTopbar.vue';
import { createShellI18n } from './i18n';
import { createShellSession, SESSION_KEY, type SessionMe } from './session';
import { SHELL_CONFIG_KEY, type ShellConfig } from './shell-config';
import { useTopbarMenu } from './topbar-menu';

// Wider than a phone the bar keeps everything at its end, but a long title can still have too little room beside
// actions with words: Tariffs › a tariff, on a tablet held upright (800 px), read «ZZA1…» over «Terra…» beside «Edit»,
// «Make general» and «Deactivate». Then the view's actions fold into «⋮», and «My apps», the project's piece and the
// bell stay where they are.
const OWNER: SessionMe = {
  user: { id: 'u1', label: 'Ana Gil' },
  permissions: [],
  menu: [{ id: 'sale', label: 'Sales', items: [{ path: '/sale', label: 'Sales', icon: 'ion:cart-outline' }] }],
  apps: [{ label: 'sale', state: 'on' }],
  language: 'en',
};

const Piece = defineComponent({
  setup() {
    const menu = useTopbarMenu();
    return () => h('button', { 'data-testid': 'project-topbar', 'aria-label': 'Assistant' }, menu ? 'Assistant' : '');
  },
});

const HUB: Partial<ShellConfig> = { home: true, sidebar: { groups: [] }, chrome: { topbar: Piece }, actionNotices: () => ({ notices: ref([]), failed: ref(false) }) };
const OF_THE_BAR = ['topbar-more', 'topbar-apps', 'project-topbar', 'action-bell', 'edit', 'default', 'deactivate'];

let router: Router;
let barWidth: ReturnType<typeof barOfWidth>;
let width = 800;
/** Whether the title, as the bar lays it out now, runs past its two lines. */
let cut = true;

beforeEach(async () => {
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' }, meta: { auth: true } }] });
  await router.push('/');
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined } as unknown as MediaQueryList);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.localName === 'ion-toolbar' ? width : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('topbar-title') && cut ? 61 : 0;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  cut = true;
});

async function mountBar(px: number, actions: string[], title = 'ZZA10-Terraza cubierta') {
  width = px;
  barWidth = barOfWidth(px);
  const titled = ref(title);
  const bar = mount(
    defineComponent(() => () => h(onPage(AppTopbar, { title: titled.value }, { actions: () => actions.map((name) => h('button', { 'data-testid': name }, name)) }))),
    {
      global: {
        plugins: [router, createShellI18n({ locale: 'en' })],
        provide: { [SHELL_CONFIG_KEY as symbol]: { homePath: '/', ...HUB }, [SESSION_KEY as symbol]: createShellSession(ref(OWNER), ref('live')) },
        stubs: { IonModal: IonModalStub, IonPopover: PopoverStub },
      },
    },
  );
  await flushPromises();
  await nextTick();
  return { bar, titled };
}

type Bar = Awaited<ReturnType<typeof mountBar>>['bar'];
const inBar = (bar: Bar) =>
  bar
    .get('ion-buttons[slot="end"]')
    .findAll(OF_THE_BAR.map((id) => `[data-testid="${id}"]`).join(', '))
    .filter((button) => !button.element.closest('[data-stub="ion-popover"]'))
    .map((button) => button.attributes('data-testid'));

async function rowsOfMore(bar: Bar) {
  await bar.get('[data-testid="topbar-more"]').trigger('click');
  return bar.get('[data-testid="topbar-more-menu"]').findAll('[data-testid]').map((row) => row.attributes('data-testid'));
}

describe('AppTopbar wider than a phone: the view’s actions fold into «⋮» when they leave the title cut', () => {
  it('a tablet held upright: «⋮» takes the view’s actions, and «My apps», the piece and the bell stay', async () => {
    const { bar } = await mountBar(800, ['edit', 'default', 'deactivate']);
    expect(inBar(bar)).toEqual(['topbar-more', 'topbar-apps', 'project-topbar', 'action-bell']);
    expect(await rowsOfMore(bar)).toEqual(['edit', 'default', 'deactivate']);
  });

  it('with room for the title, the actions stay in the bar', async () => {
    cut = false;
    const { bar } = await mountBar(800, ['edit', 'default', 'deactivate']);
    expect(inBar(bar)).toEqual(['edit', 'default', 'deactivate', 'topbar-apps', 'project-topbar', 'action-bell']);
  });

  it('turned sideways, wider than where they folded, they come back to the bar once the title has room', async () => {
    const { bar } = await mountBar(800, ['edit', 'default', 'deactivate']);
    cut = false;
    width = 1280;
    barWidth.resize(1280);
    await flushPromises();
    await nextTick();
    expect(inBar(bar)).toEqual(['edit', 'default', 'deactivate', 'topbar-apps', 'project-topbar', 'action-bell']);
  });

  it('a screen with no actions of its own shows no «⋮», whatever its title', async () => {
    const { bar } = await mountBar(800, []);
    expect(inBar(bar)).toEqual(['topbar-apps', 'project-topbar', 'action-bell']);
  });
});
