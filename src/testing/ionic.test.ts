import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import pkg from '../../package.json';
import { FakeIonSearchbar, PopoverStub } from './ionic';

// A test of a page without Vue defines its own `ion-searchbar`: the stand-ins load neither Ionic nor the table.
vi.mock('@ionic/vue', () => {
  throw new Error('the Ionic stand-ins loaded Ionic');
});
vi.mock('../components/DataTable/DataTable.vue', () => {
  throw new Error('the Ionic stand-ins loaded the DataTable');
});

describe('@erplora/ui/testing/ionic: stand-ins for the Ionic elements that only work in a real browser', () => {
  it('is a package entry point of its own, apart from the DataTable’s helpers', () => {
    expect((pkg.exports as Record<string, string>)['./testing/ionic']).toBe('./src/testing/ionic.ts');
  });

  it('loads neither Ionic nor the DataTable, so a test of a page without Vue can register its searchbar', async () => {
    const entry = await import('./ionic');
    expect(Object.keys(entry).sort()).toEqual(['FakeIonSearchbar', 'PopoverStub']);
  });
});

describe('PopoverStub: an `ion-popover` that shows its content in happy-dom', () => {
  const Page = defineComponent({
    setup() {
      const open = ref(false);
      const closing = ref(0);
      const dismissed = ref(0);
      return { open, closing, dismissed };
    },
    render() {
      return h('div', [
        h('button', { class: 'toggle', onClick: () => (this.open = !this.open) }),
        h(
          PopoverStub,
          { isOpen: this.open, 'data-testid': 'menu', onWillDismiss: () => this.closing++, onDidDismiss: () => this.dismissed++ },
          () => h('p', 'Edit'),
        ),
      ]);
    },
  });

  it('paints its content only while it is open, with the attributes the page gave it', async () => {
    const wrapper = mount(Page);
    expect(wrapper.find('p').exists()).toBe(false);
    await wrapper.find('.toggle').trigger('click');
    expect(wrapper.find('[data-stub="ion-popover"]').attributes('data-testid')).toBe('menu');
    expect(wrapper.find('p').text()).toBe('Edit');
    await wrapper.find('.toggle').trigger('click');
    expect(wrapper.find('p').exists()).toBe(false);
  });

  it('hands `didDismiss` over to the page, as Ionic does when the popover closes', async () => {
    const wrapper = mount(Page);
    wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
    await wrapper.vm.$nextTick();
    expect((wrapper.vm as unknown as { dismissed: number }).dismissed).toBe(1);
  });

  it('hands `willDismiss` over to the page, as Ionic does when the popover begins closing', async () => {
    const wrapper = mount(Page);
    wrapper.findComponent(PopoverStub).vm.$emit('willDismiss');
    await wrapper.vm.$nextTick();
    expect((wrapper.vm as unknown as { closing: number }).closing).toBe(1);
  });
});

describe('FakeIonSearchbar: an `ion-searchbar` with its inner input and clear button', () => {
  customElements.define('stand-in-searchbar', FakeIonSearchbar);

  it('builds its input and clear button once it is on the page, and gives the input as Ionic does', async () => {
    const bar = document.createElement('stand-in-searchbar') as FakeIonSearchbar;
    await expect(bar.getInputElement()).rejects.toThrow('not rendered');
    document.body.append(bar);
    const input = await bar.getInputElement();
    expect(input.tagName).toBe('INPUT');
    expect(input.getAttribute('aria-label')).toBe('search text');
    expect(bar.querySelector('.searchbar-clear-button')?.getAttribute('aria-label')).toBe('reset');
    bar.remove();
    document.body.append(bar);
    expect(bar.querySelectorAll('input')).toHaveLength(1);
    bar.remove();
  });
});
