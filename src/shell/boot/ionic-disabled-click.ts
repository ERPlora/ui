// A native `<button disabled>` never fires a click. An `ion-button` turned off still does until Ionic paints it
// disabled on its next render, a frame later or more on a busy tablet, so a second quick tap on a button bound to
// `:disabled="pending"` ran its command twice. The shell stops those taps before any handler sees them.

type MaybeDisabled = EventTarget & { tagName?: string; disabled?: boolean };

const isDisabledButton = (node: MaybeDisabled): boolean => node.tagName === 'ION-BUTTON' && node.disabled === true;

/** Stops every click on or inside a disabled `ion-button` of `target`; the returned function stops guarding. */
export function stopClicksOnDisabledButtons(target: Document): () => void {
  const onClick = (event: Event): void => {
    if (!event.composedPath().some((node) => isDisabledButton(node as MaybeDisabled))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  target.addEventListener('click', onClick, true);
  return () => target.removeEventListener('click', onClick, true);
}
