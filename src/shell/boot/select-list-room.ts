// Ionic opens a dropdown's list under its field and, when the whole list does not fit there, over it only if the
// whole list fits over it; otherwise it squeezes the list into what is left under the field. A long list on the last
// field of a dialog (dozens of products) came out as a strip of one or two rows at the screen's foot, over the dialog's
// buttons. As a native <select> does, the list here is as tall as the larger side has room for: Ionic then opens it
// under the field if it fits there, and over it otherwise, scrolling inside.
import { cssZoomOf } from '../css-zoom';

/** Kept between the list and the screen's edge: more than Ionic's own margins for a list narrower than its field
 *  (25 px of safe area and 5 of padding), so the list always fits the side it is given. */
const EDGE = 32;

type AnchoredPopover = HTMLElement & { event?: { target?: unknown; detail?: { ionShadowTarget?: unknown } } };

/** The field the list opens against, as Ionic finds it: the element the click names, else the one it landed on. */
function fieldOf(popover: AnchoredPopover): Element | null {
  const anchor = popover.event?.detail?.ionShadowTarget ?? popover.event?.target;
  return anchor instanceof Element ? anchor : null;
}

/** The room on the larger side of `field`, in the page's CSS pixels: what the browser measures comes in screen pixels,
 *  scaled by the interface size. */
function roomBeside(field: Element): number {
  const zoom = cssZoomOf(field);
  const box = field.getBoundingClientRect();
  const screen = field.ownerDocument.defaultView?.innerHeight ?? 0;
  const above = box.top / zoom - EDGE;
  const below = (screen - box.bottom) / zoom - EDGE;
  return Math.floor(Math.max(above, below));
}

/** Sizes every select's list as it opens on `target`; the returned function stops. */
export function openSelectListsWhereTheyFit(target: Document): () => void {
  const onWillPresent = (event: Event): void => {
    const popover = event.target as AnchoredPopover;
    if (!popover.classList?.contains('select-popover')) return;
    const field = fieldOf(popover);
    const room = field ? roomBeside(field) : 0;
    if (room > 0) popover.style.setProperty('--max-height', `${room}px`);
  };
  target.addEventListener('ionPopoverWillPresent', onWillPresent, true);
  return () => target.removeEventListener('ionPopoverWillPresent', onWillPresent, true);
}
