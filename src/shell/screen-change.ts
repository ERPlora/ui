// When the screen under the shell's notices changes while they stay on it: another page comes on view, a dialog opens or
// closes, the screen stops scrolling or one of its controls turns on or off. A notice placed clear of the controls of the
// screen it came with places itself again then: kept where it was, it covers what the new screen put under it and takes
// its tap.
import { onScopeDispose, watch, type WatchSource } from 'vue';

/** Ionic says it on the page that has come on view, without bubbling: it is heard on its way down (capture). */
const PAGE_ON_VIEW = 'ionViewDidEnter';

/** What Ionic's dialogs say on the page once one is open, on its way out or gone. */
const DIALOG_EVENTS = ['didPresent', 'willDismiss', 'didDismiss'];

/** How long the screen stays still, after a scroll or a control that turned on or off, before it counts as changed: a
 *  flick goes on moving for a while, and a form turns several controls at once. */
export const QUIET_MS = 150;

type Content = HTMLElement & { getScrollElement?: () => Promise<HTMLElement> };

/**
 * Calls `changed` whenever the screen under the notices changes, until the scope that asked is gone. A scroll counts once
 * the screen has been still for {@link QUIET_MS}, in the document or in the box of an `ion-content`, which Ionic keeps
 * in its shadow, out of the document's reach: the box of each one is listened to as it comes, with its page or its
 * dialog, and whenever `notices` (the notices on screen) change: Ionic shows the first page of a visit without saying it
 * has come on view. A control that turns on or off (its `disabled`) counts the same way: one that is off takes no tap, so
 * a notice may stand on it, and has to move once it turns on (a «Save» that turns on once something has changed).
 */
export function onScreenChange(changed: () => void, notices: WatchSource<unknown>): void {
  const listening = new AbortController();
  const { signal } = listening;
  let still: ReturnType<typeof setTimeout> | undefined;
  const onceStill = (): void => {
    clearTimeout(still);
    still = setTimeout(changed, QUIET_MS);
  };
  const listenToContents = (): void => {
    for (const content of document.querySelectorAll<Content>('ion-content')) {
      void content.getScrollElement?.().then((box) => box.addEventListener('scroll', onceStill, { passive: true, signal }));
    }
  };
  const onScreen = (): void => {
    listenToContents();
    changed();
  };
  document.addEventListener(PAGE_ON_VIEW, onScreen, { capture: true, signal });
  for (const name of DIALOG_EVENTS) document.addEventListener(name, onScreen, { signal });
  document.addEventListener('scroll', onceStill, { capture: true, passive: true, signal });
  const turned = new MutationObserver(onceStill);
  turned.observe(document.body, { subtree: true, attributeFilter: ['disabled'] });
  watch(notices, listenToContents, { immediate: true });
  onScopeDispose(() => {
    listening.abort();
    turned.disconnect();
    clearTimeout(still);
  });
}
