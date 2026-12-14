import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, defineComponent, h, type MaybeRefOrGetter, ref } from 'vue';

import { type AssistantPageContext, openPageContext, useAssistantPageContext } from './useAssistantPageContext';

// Ionic fires its view hooks only inside IonRouterOutlet; here they are captured and fired by hand, page by page.
const ionic = vi.hoisted(() => ({ leave: [] as Array<() => void>, enter: [] as Array<() => void> }));
vi.mock('@ionic/vue', () => ({
  onIonViewDidLeave: (hook: () => void) => void ionic.leave.push(hook),
  onIonViewWillEnter: (hook: () => void) => void ionic.enter.push(hook),
}));

beforeEach(() => {
  ionic.leave.length = 0;
  ionic.enter.length = 0;
});

const MAIL: AssistantPageContext = { icon: 'ion:mail-outline', title: 'Cena de empresa, 12 personas', subtitle: 'Lucía Ferrer' };
const NEW: AssistantPageContext = { icon: 'ion:create-outline', title: 'Correo nuevo' };

/** A page that declares `context`, with the hooks Ionic gives it: `leave` and `enter`. */
function mountPage(context: MaybeRefOrGetter<AssistantPageContext | null>) {
  const leave = ionic.leave.length;
  const enter = ionic.enter.length;
  const page = mount(
    defineComponent({
      setup() {
        useAssistantPageContext(context);
        return () => h('div');
      },
    }),
  );
  return { page, leave: () => ionic.leave[leave](), enter: () => ionic.enter[enter]() };
}

describe('useAssistantPageContext', () => {
  it('is nothing when no page declares what it has open', () => {
    expect(openPageContext()).toBeNull();
  });

  it('is what the page declares while it is mounted, and nothing once it is closed', () => {
    const { page } = mountPage(MAIL);
    expect(openPageContext()).toEqual(MAIL);
    page.unmount();
    expect(openPageContext()).toBeNull();
  });

  it('a page left under another says nothing until the person comes back to it', () => {
    const { page, leave, enter } = mountPage(MAIL);
    // Ionic enters a page on its first show too, right after mounting it.
    enter();
    leave();
    expect(openPageContext()).toBeNull();
    enter();
    expect(openPageContext()).toEqual(MAIL);
    page.unmount();
  });

  it('follows what the page has open, and the panel sees each change', () => {
    const open = ref<AssistantPageContext | null>(MAIL);
    const { page } = mountPage(open);
    const seen = computed(openPageContext);
    expect(seen.value).toEqual(MAIL);
    open.value = NEW;
    expect(seen.value).toEqual(NEW);
    open.value = null;
    expect(seen.value).toBeNull();
    page.unmount();
  });

  it('of two pages, the one the person came to last says it', () => {
    const under = mountPage(MAIL);
    const over = mountPage(NEW);
    expect(openPageContext()).toEqual(NEW);
    over.leave();
    under.enter();
    expect(openPageContext()).toEqual(MAIL);
    over.page.unmount();
    under.page.unmount();
  });
});
