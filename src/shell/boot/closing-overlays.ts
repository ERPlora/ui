// Ionic keeps an overlay it is closing on the screen while it slides away, and its content still takes taps then:
// Ionic turns the overlay's taps off, but its own wrapper turns them on again. A tablet busy with what the first tap of
// a double tap did attends the second before the dialog has moved, so it reached the same button: «Add» of a dish's
// sheet, which closes the sheet and sends nothing, put the dish in twice. From the moment Ionic starts closing a dialog,
// a menu or any other overlay (`willDismiss`) until it is gone (`didDismiss`) or opens again (`willPresent`), a tap
// inside it is stopped before any handler sees it.

/** Stops every click on `target` that lands inside an overlay Ionic is closing; the returned function stops guarding. */
export function stopClicksOnClosingOverlays(target: Document): () => void {
  const closing = new WeakSet<EventTarget>();

  const startsClosing = (event: Event): void => {
    if (event.target) closing.add(event.target);
  };
  const isBack = (event: Event): void => {
    if (event.target) closing.delete(event.target);
  };
  const onClick = (event: Event): void => {
    if (!event.composedPath().some((node) => closing.has(node))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const listeners: Array<[string, (event: Event) => void]> = [
    ['willDismiss', startsClosing],
    ['didDismiss', isBack],
    ['willPresent', isBack],
    ['click', onClick],
  ];
  for (const [name, listener] of listeners) target.addEventListener(name, listener, true);
  return () => {
    for (const [name, listener] of listeners) target.removeEventListener(name, listener, true);
  };
}
