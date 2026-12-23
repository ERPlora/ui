// On a phone's or a tablet's browser Ionic keeps room for the on-screen keyboard under the page (`--keyboard-offset` of
// its ion-content) from the moment a field takes the cursor, but only starts listening for the cursor to leave once it
// has brought the field into view, a second and a half later. A field left sooner (a short message sent at once) kept
// its room for good: a chat's box stayed halfway up the screen, over an empty band. Here every field left gives its
// page's room back, however soon.

/** What Ionic waits before it gives the room back: enough for the cursor to reach the next field, with no jump. */
const HANDOVER_MS = 120;
const ROOM = '--keyboard-offset';
const FIELD = 'ion-input, ion-textarea';

const contentOf = (node: EventTarget | null): HTMLElement | null =>
  node instanceof Element ? (node.closest(FIELD)?.closest<HTMLElement>('ion-content') ?? null) : null;

/** Gives back the keyboard's room under a page once none of its fields has the cursor; the returned function stops. */
export function giveBackTheKeyboardRoom(target: Document): () => void {
  const onFocusOut = (event: Event): void => {
    const content = contentOf(event.target);
    if (!content) return;
    setTimeout(() => {
      if (!content.style.getPropertyValue(ROOM) || contentOf(target.activeElement) === content) return;
      content.style.setProperty(ROOM, '0px');
    }, HANDOVER_MS);
  };
  target.addEventListener('focusout', onFocusOut, true);
  return () => target.removeEventListener('focusout', onFocusOut, true);
}
