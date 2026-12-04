import { type Component, defineComponent, h } from 'vue';

/** `component` with its props and slots inside a screen's `.ion-page`, as the app always paints it. */
export function onPage(component: Component, props: Record<string, unknown>, slots: Record<string, unknown> = {}) {
  return defineComponent(() => () => h('div', { class: 'ion-page' }, [h(component, props, slots)]));
}
