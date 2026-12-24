import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PopoverStub } from '../testing/ionic';
import { barOfWidth } from './__tests__/bar-width';
import { type TitleRoom, titleRoom } from './__tests__/title-room';
import AppTopbar from './AppTopbar.vue';
import { useBarFolded } from './bar-folded';
import { createShellI18n } from './i18n';
import { createShellSession, SESSION_KEY } from './session';
import { SHELL_CONFIG_KEY } from './shell-config';

const PHONE = 390;
const TABLET = 820;
const DESK = 1440;

let page: ReturnType<typeof barOfWidth>;
let room: TitleRoom;

beforeEach(() => {
  room = titleRoom(TABLET);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A page whose «Save» is in the bar, and at its foot while the bar is folded. */
async function mountPage(at: number) {
  room.width = at;
  page = barOfWidth(at);
  const title = ref('Quote P-0001');
  const Sheet = defineComponent(() => {
    const folded = useBarFolded();
    const button = (id: string) => h('button', { key: id, 'data-testid': id }, id);
    return () =>
      h('div', { class: 'ion-page' }, [
        h(AppTopbar, { title: title.value }, { actions: () => [button('pdf'), button('email'), ...(folded.value ? [] : [button('save')])] }),
        folded.value ? h('footer', [button('save')]) : null,
      ]);
  });
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] });
  await router.push('/');
  const wrapper = mount(Sheet, {
    global: {
      plugins: [router, createShellI18n({ locale: 'en' })],
      provide: {
        [SHELL_CONFIG_KEY as symbol]: { homePath: '/' },
        [SESSION_KEY as symbol]: createShellSession(ref(undefined), ref('live')),
      },
      stubs: { IonPopover: PopoverStub },
    },
  });
  await flushPromises();
  const saves = () => wrapper.findAll('[data-testid="save"]').map((save) => (save.element.closest('footer') ? 'foot' : 'bar'));
  const more = () => wrapper.find('[data-testid="topbar-more"]').exists();
  const resize = async (to: number) => {
    room.width = to;
    page.resize(to);
    await flushPromises();
  };
  return { title, saves, more, resize };
}

describe('useBarFolded: a page knows that its bar has folded its actions into «⋮»', () => {
  it('on a narrow page they always are', async () => {
    room.cut = false;
    const { saves, more } = await mountPage(PHONE);
    expect([more(), saves()]).toEqual([true, ['foot']]);
  });

  it('on a tablet held upright they are while they would leave the title cut, and its button goes to the foot', async () => {
    const { saves, more } = await mountPage(TABLET);
    expect([more(), saves()]).toEqual([true, ['foot']]);
  });

  it('with room for the title they are not, and its button is in the bar', async () => {
    room.cut = false;
    const { saves, more } = await mountPage(TABLET);
    expect([more(), saves()]).toEqual([false, ['bar']]);
  });

  it('follows the bar: turned sideways the button comes back to it, and a longer title sends it to the foot again', async () => {
    const { title, saves, more, resize } = await mountPage(TABLET);
    room.cut = false;
    await resize(DESK);
    expect([more(), saves()]).toEqual([false, ['bar']]);
    room.cut = true;
    title.value = 'Quote P-0001 for a customer with a long name';
    await flushPromises();
    expect([more(), saves()]).toEqual([true, ['foot']]);
  });
});
