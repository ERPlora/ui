// What the router never sees: the page itself going away (the browser's Back on the first page of the visit, a reload,
// the tab closed). The browser asks with its own question and its own words. The installed app has none to show.
import { type MaybeRefOrGetter, onScopeDispose, toValue } from 'vue';

import { useSurface } from './surface';

let leaving = false;

/** The page is about to leave on its own, with nobody there to answer (an idle till that signs out): nothing holds it. */
export function leaveWithoutAsking(): void {
  leaving = true;
}

/** The browser asks before the page goes away while `unsaved` says something would be lost. */
export function useAskBeforeUnload(unsaved: MaybeRefOrGetter<boolean>): void {
  const { surface } = useSurface();
  const ask = (event: BeforeUnloadEvent): void => {
    if (leaving || surface.value === 'mobile' || surface.value === 'desktop' || !toValue(unsaved)) return;
    event.preventDefault();
    // Browsers from before 2023 ask only when this is set.
    event.returnValue = true;
  };
  window.addEventListener('beforeunload', ask);
  onScopeDispose(() => window.removeEventListener('beforeunload', ask));
}
