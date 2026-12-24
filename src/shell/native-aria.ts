// Ionic hands the `aria-*` of its buttons, and the name of a button `ion-item`, `ion-card`, `ion-segment-button` or
// `ion-tab-button`, to the button or link it draws inside only once, when the element loads, and afterwards follows
// only a few of them (`ion-button`: its name, `aria-checked` and `aria-pressed`). A state or a name that changes while
// the screen is open (expanded, current page, disabled, a new language…) goes through this directive instead of a bound
// attribute, so the inner button, the one a screen reader announces, stays in step.
import type { ObjectDirective } from 'vue';

/** The ARIA attributes the inner button carries; `undefined` takes one off. */
export type NativeAria = Record<`aria-${string}`, string | undefined>;

type IonicElement = HTMLElement & { componentOnReady?: () => Promise<unknown> };

const latest = new WeakMap<IonicElement, NativeAria>();
const loaded = new WeakSet<IonicElement>();

function write(target: Element, state: NativeAria, before: NativeAria = {}): void {
  for (const name of Object.keys(before)) if (!(name in state)) target.removeAttribute(name);
  for (const [name, value] of Object.entries(state)) {
    if (value === undefined) target.removeAttribute(name);
    else target.setAttribute(name, value);
  }
}

const inner = (host: IonicElement): Element | null | undefined => host.shadowRoot?.querySelector('button, a');

function settle(host: IonicElement, native: Element, before?: NativeAria): void {
  const now = latest.get(host) ?? {};
  write(native, now, before);
  for (const name of Object.keys({ ...before, ...now })) host.removeAttribute(name);
}

function sync(host: IonicElement, state: NativeAria, before?: NativeAria): void {
  latest.set(host, state);
  const native = loaded.has(host) ? inner(host) : undefined;
  if (native) return settle(host, native, before);
  // Until Ionic has loaded the element, the state waits on it: Ionic hands it over as it loads.
  write(host, state, before);
  void customElements
    .whenDefined(host.localName)
    .then(() => host.componentOnReady?.())
    .then(() => {
      const ready = inner(host);
      if (!ready) return;
      loaded.add(host);
      settle(host, ready, before);
    });
}

/** `v-native-aria="{ 'aria-expanded': String(open) }"` on an Ionic button (or a button `ion-item`, `ion-card`…). */
export const vNativeAria: ObjectDirective<IonicElement, NativeAria> = {
  mounted: (el, { value }) => sync(el, value),
  updated: (el, { value, oldValue }) => sync(el, value, oldValue ?? undefined),
};
