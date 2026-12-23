import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it } from 'vitest';

import AppPage from './AppPage.vue';
import { createShellI18n } from './i18n';

// Ionic takes a window out of the page while it shows it (to `ion-app`). A piece of the page that changes meanwhile
// goes where it was, never «before the window», which is no longer there: Vue would throw, and the page and the window
// would stop answering.

const LAYOUTS = ['fluid', 'detail', 'detail-fill', 'fill'] as const;

afterEach(() => {
  document.body.innerHTML = '';
});

async function pageWithItsWindowUp(contentLayout: string) {
  const empty = ref(true);
  const extra = ref(false);
  const title = ref('Connect');
  const Page = defineComponent({
    components: { AppPage },
    setup: () => ({ contentLayout, empty, extra, title }),
    template: `
      <AppPage title="Inbox" :content-layout="contentLayout">
        <p class="top">top</p>
        <p v-if="empty" class="empty">none</p>
        <ul v-else class="list"></ul>
        <hr v-if="extra" class="extra">
        <dialog class="window">{{ title }}</dialog>
      </AppPage>`,
  });
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] });
  const wrapper = mount(Page, { attachTo: document.body, global: { plugins: [router, createShellI18n({ locale: 'en' })] } });
  await flushPromises();
  const window = document.querySelector<HTMLElement>('.window')!;
  document.body.append(window);
  const pieces = () => [...wrapper.get('.top').element.parentElement!.children].map((piece) => piece.className);
  return { empty, extra, title, window, pieces };
}

describe('AppPage: what changes in the page while a window of it is up', () => {
  it.each(LAYOUTS)('takes its place, in order, and the window goes on answering (%s)', async (layout) => {
    const page = await pageWithItsWindowUp(layout);
    page.empty.value = false;
    await flushPromises();
    expect(page.pieces()).toEqual(['top', 'list']);
    page.extra.value = true;
    page.title.value = 'Who sees it';
    await flushPromises();
    expect(page.pieces()).toEqual(['top', 'list', 'extra']);
    expect(page.window.textContent).toBe('Who sees it');
    page.extra.value = false;
    page.empty.value = true;
    await flushPromises();
    expect(page.pieces()).toEqual(['top', 'empty']);
  });
});
