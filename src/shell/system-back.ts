// Android's Back on the installed app closes a screen's own layers (a list's filters panel, the till's ⋮ screen menu,
// the inbox's conversation over its list): parts of the page, not Ionic overlays, which the shell cannot see nor close.
// The contract: on every press the shell dispatches a cancelable `erplora:back` on `window`; a screen with something
// open closes its TOPMOST layer synchronously and calls `preventDefault()`, and the shell keeps the screen. With
// nothing open the event is left alone: the shell's Back.
//
// The browser's own Back asks the same way, saying it is the browser's: a layer it is not for (`browser: false`) is passed
// over. That is one with its own step in the address, which that Back undoes by itself, or a panel beside the page.
//
// Topmost is the last opened, so the layers open now are kept in one stack, and one listener on `window` lives while
// it is not empty. Only the layers of the screen on view count: Ionic keeps a screen mounted, hidden, under the one
// pushed over it, with whatever was open, and that one must not take the Back of the screen on top.
import { getCurrentInstance, type MaybeRefOrGetter, onScopeDispose, toValue, watch, type WatchSource } from 'vue';

export const SHELL_BACK_EVENT = 'erplora:back';

/** Said on `window` as a layer the browser's Back closes opens: on the first page of a visit nothing of the app is behind
 *  in the history, and that Back would leave without asking unless the shell adds a step for it. */
export const BACK_LAYER_EVENT = 'erplora:back-layer';

/** Ionic's class on a page of its stack that is not on view. */
const HIDDEN_PAGE = '.ion-page-hidden';

/** Who pressed Back: the installed app's button or the browser's own. */
export type BackFrom = 'system' | 'browser';

export interface SystemBackOptions {
  /** Is the browser's own Back for this layer too? Default true. */
  browser?: MaybeRefOrGetter<boolean>;
}

type Layer = { close: () => void; onView: () => boolean; takes: (from: BackFrom) => boolean };

/** The own layers open now, bottom first. */
const layers: Layer[] = [];

function drop(layer: Layer): void {
  const at = layers.indexOf(layer);
  if (at < 0) return;
  layers.splice(at, 1);
  if (!layers.length) window.removeEventListener(SHELL_BACK_EVENT, onBack);
}

function onBack(event: Event): void {
  if (event.defaultPrevented) return;
  const from = (event as CustomEvent<{ from?: BackFrom } | null>).detail?.from ?? 'system';
  for (let at = layers.length - 1; at >= 0; at--) {
    const layer = layers[at];
    if (!layer.onView() || !layer.takes(from)) continue;
    event.preventDefault();
    layer.close();
    return;
  }
}

/** The shell asks the screen on view to close its topmost own layer: `true` when one took the press. */
export function askSystemBack({ from = 'system', win = window }: { from?: BackFrom; win?: Window } = {}): boolean {
  const ask = new CustomEvent(SHELL_BACK_EVENT, { cancelable: true, detail: { from } });
  win.dispatchEvent(ask);
  return ask.defaultPrevented;
}

/** While `open` is true, the system Back calls `close` — one press, one layer, the topmost first. */
export function useSystemBack(open: WatchSource<boolean>, close: () => void, options: SystemBackOptions = {}): void {
  const instance = getCurrentInstance();
  const layer: Layer = {
    close: () => close(),
    onView: () => {
      // The component's root, or the parent of its anchor when it renders a fragment or nothing.
      const node = instance?.proxy?.$el as Node | null | undefined;
      const element = node instanceof Element ? node : node?.parentElement;
      return !element?.closest(HIDDEN_PAGE);
    },
    takes: (from) => from === 'system' || toValue(options.browser ?? true),
  };
  watch(
    open,
    (isOpen) => {
      drop(layer);
      if (!isOpen) return;
      if (!layers.length) window.addEventListener(SHELL_BACK_EVENT, onBack);
      layers.push(layer);
      if (layer.takes('browser')) window.dispatchEvent(new CustomEvent(BACK_LAYER_EVENT));
    },
    // In step with `open`: the stack keeps the order the layers opened in, and a closed layer is off it before the
    // next press, repainted or not.
    { immediate: true, flush: 'sync' },
  );
  onScopeDispose(() => drop(layer));
}
