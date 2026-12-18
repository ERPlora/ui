import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import type { ViewTab } from './useViewQuery';
import { useViewQuery } from './useViewQuery';
import ViewTabs from './ViewTabs.vue';

const VIEWS: ViewTab[] = [
  { id: 'data', label: 'Details' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'orders', label: 'Orders' },
];

function tabs(modelValue = 'purchases') {
  const wrapper = mount(ViewTabs, {
    props: { views: VIEWS, label: 'Parts of the record', testid: 'customer-views', modelValue },
    attachTo: document.body,
  });
  const strip = () => wrapper.find('[data-testid="customer-views"]');
  const choose = async (value: unknown) => {
    strip().element.dispatchEvent(new CustomEvent('ionChange', { detail: { value }, bubbles: true }));
    await flushPromises();
  };
  return { wrapper, strip, choose, tab: (id: string) => wrapper.find(`[data-testid="customer-views-${id}"]`) };
}

describe('ViewTabs', () => {
  it('is a named segment with one button per view, each saying its label', () => {
    const t = tabs();

    expect(t.strip().element.tagName).toBe('ION-SEGMENT');
    expect(t.strip().attributes('aria-label')).toBe('Parts of the record');
    expect((t.strip().element as HTMLElement & { value?: string }).value).toBe('purchases');
    const buttons = t.wrapper.findAll('ion-segment-button');
    expect(buttons.map((button) => button.attributes('data-testid'))).toEqual([
      'customer-views-data',
      'customer-views-purchases',
      'customer-views-orders',
    ]);
    // Stencil's slot patch hides `textContent` of ion-label under happy-dom: read its markup, without Vue's comments.
    const labels = buttons.map((button) => button.get('ion-label').element.innerHTML.replace(/<!--.*?-->/g, '').trim());
    expect(labels).toEqual(['Details', 'Purchases', 'Orders']);
    expect((t.tab('orders').element as HTMLElement & { value?: string }).value).toBe('orders');
    t.wrapper.unmount();
  });

  it('is a strip that slides: it starts at the first tab, every tab is in reach and the one chosen comes into view', () => {
    // Ionic's scrollable segment: a finger slides it instead of dragging the selection, and on opening and on each
    // choice it scrolls the chosen tab into view. Without it, seven menus on a phone hid the first ones.
    const t = tabs();

    expect((t.strip().element as HTMLElement & { scrollable?: boolean }).scrollable).toBe(true);
    t.wrapper.unmount();
  });

  it('tells the page the view chosen', async () => {
    const t = tabs();

    await t.choose('orders');

    expect(t.wrapper.emitted('update:modelValue')).toEqual([['orders']]);
    t.wrapper.unmount();
  });

  it('says nothing when the view chosen is the one shown or one it does not have', async () => {
    const t = tabs();

    await t.choose('purchases');
    await t.choose('nope');
    await t.choose(undefined);

    expect(t.wrapper.emitted('update:modelValue')).toBeUndefined();
    t.wrapper.unmount();
  });

  it('with useViewQuery, puts the view chosen in the address', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/customer', component: { render: () => null } }] });
    await router.push('/customer?search=marta');
    await router.isReady();
    const page = defineComponent({
      setup() {
        const { view } = useViewQuery(VIEWS.map((tab) => tab.id));
        return () =>
          h(ViewTabs, {
            views: VIEWS,
            label: 'Parts of the record',
            testid: 'customer-views',
            modelValue: view.value,
            'onUpdate:modelValue': (next: string) => (view.value = next),
          });
      },
    });
    const wrapper = mount(page, { global: { plugins: [router] }, attachTo: document.body });
    const strip = wrapper.find('[data-testid="customer-views"]');

    strip.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'orders' }, bubbles: true }));
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ view: 'orders' });
    expect((strip.element as HTMLElement & { value?: string }).value).toBe('orders');
    wrapper.unmount();
  });
});
