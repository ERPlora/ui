// A part of a screen that holds changes the person has not saved yet signs up from its setup, and the screen's bar
// (`AppTopbar`, on every screen of the shell) asks «Discard changes?» before the screen is left. A window asks through
// its own `canDismiss` instead, and when the page itself goes away the browser asks. Kept free of the question itself
// so any form can sign up without importing the dialog.
import { getCurrentInstance, type MaybeRefOrGetter, onScopeDispose, toValue } from 'vue';

import { useAskBeforeUnload } from './ask-before-unload';

interface Holder {
  element: () => Element | null;
  dirty: () => boolean;
}

const holders = new Set<Holder>();

/** Whether the part is on the screen on view: Ionic keeps the screens left behind it hidden, with what they held. */
function onView({ element }: Holder): boolean {
  const part = element();
  return part !== null && !part.closest('.ion-page-hidden');
}

/** The part holds its screen while `dirty` says it has changes. Outside a component's setup it holds nothing. */
export function useUnsavedScreen(dirty: MaybeRefOrGetter<boolean>): void {
  const instance = getCurrentInstance();
  if (!instance) return;
  const holder: Holder = {
    element: () => {
      const node = instance.vnode.el as Node | null;
      return node instanceof Element ? node : (node?.parentElement ?? null);
    },
    dirty: () => toValue(dirty),
  };
  holders.add(holder);
  useAskBeforeUnload(() => onView(holder) && holder.dirty());
  onScopeDispose(() => {
    holders.delete(holder);
  });
}

/** Whether a part of the screen (`ion-page`) that holds `inside` has changes not saved yet. */
export function unsavedOn(inside: Element): boolean {
  const screen = inside.closest('.ion-page');
  if (!screen) return false;
  for (const holder of holders) {
    const element = holder.element();
    if (element && screen.contains(element) && holder.dirty()) return true;
  }
  return false;
}
