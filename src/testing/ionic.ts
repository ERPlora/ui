// `@erplora/ui/testing/ionic`: stand-ins for the Ionic elements that only work in a real browser, for the tests of a
// page in happy-dom. They load neither Ionic nor the DataTable, so the test of a page without Vue can use them too.
import { defineComponent, h } from 'vue';

/** `ion-popover` presents itself only in a real browser: the stub shows its content while open, and a test emits
 *  `willDismiss` (Ionic begins closing it) and `didDismiss` (it is gone). Pass it as
 *  `global.stubs: { IonPopover: PopoverStub }`. */
export const PopoverStub = defineComponent({
  name: 'IonPopover',
  inheritAttrs: false,
  props: { isOpen: Boolean, event: { type: null, default: undefined } },
  emits: ['willDismiss', 'didDismiss'],
  setup(props, { slots, attrs }) {
    return () => (props.isOpen ? h('div', { ...attrs, 'data-stub': 'ion-popover' }, slots.default?.()) : null);
  },
});

/** Stand-in for Ionic's `ion-searchbar`: a scoped component whose inner input and clear button carry
 *  constant names, reachable once the async `getInputElement()` resolves. Register it with
 *  `customElements.define('ion-searchbar', FakeIonSearchbar)`. */
export class FakeIonSearchbar extends HTMLElement {
  private input?: HTMLInputElement;
  connectedCallback(): void {
    if (this.input) return;
    this.input = document.createElement('input');
    this.input.setAttribute('aria-label', 'search text');
    const clear = document.createElement('button');
    clear.className = 'searchbar-clear-button';
    clear.setAttribute('aria-label', 'reset');
    this.append(this.input, clear);
  }
  async getInputElement(): Promise<HTMLInputElement> {
    if (!this.input) throw new Error('not rendered');
    return this.input;
  }
}
