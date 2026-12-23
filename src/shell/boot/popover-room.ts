// Ionic opens a popover under the button or field it is anchored to and, when the whole list does not fit there, over
// it only if the whole list fits over it; otherwise it squeezes the list into what is left under it. A long dropdown
// list on the last field of a dialog came out as a strip of one or two rows at the screen's foot, and the eight
// actions of an appointment's «⋮», low on a phone, as a box with only «Edit» in sight. As a native <select> does, the
// list here is as tall as the larger side has room for: Ionic then opens it under its anchor if it fits there, and over
// it otherwise, scrolling inside.
import { cssZoomOf } from '../css-zoom';

/** Kept between a dropdown's list and the screen's edge: the list is as wide as its field and Ionic keeps no margin
 *  for it, so this is only the air under the field's label. */
const SELECT_EDGE = 32;
/** Kept between a menu and the screen's edge: Ionic's own margins over its button, 25 px of safe area, 5 of padding
 *  and the 10 of its arrow, so the menu always fits the side it is given. */
const MENU_EDGE = 40;

type AnchoredPopover = HTMLElement & { side?: string; event?: { target?: unknown; detail?: { ionShadowTarget?: unknown } } };

/** The popovers whose height is written here: the next time one opens, it is measured again. */
const sized = new WeakSet<HTMLElement>();

/** The element the popover opens against, as Ionic finds it: the one the click names, else the one it landed on. */
function anchorOf(popover: AnchoredPopover): Element | null {
  const anchor = popover.event?.detail?.ionShadowTarget ?? popover.event?.target;
  return anchor instanceof Element ? anchor : null;
}

/** The room on the larger side of `anchor`, in the page's CSS pixels: what the browser measures comes in screen pixels,
 *  scaled by the interface size. */
function roomBeside(anchor: Element, edge: number): number {
  const zoom = cssZoomOf(anchor);
  const box = anchor.getBoundingClientRect();
  const screen = anchor.ownerDocument.defaultView?.innerHeight ?? 0;
  const above = box.top / zoom - edge;
  const below = (screen - box.bottom) / zoom - edge;
  return Math.floor(Math.max(above, below));
}

/** Whether Ionic chooses where `popover` goes, under its anchor or over it: not one that opens to another side, nor
 *  one whose own page sets its height (the list of a `Combo`). */
function placedByIonic(popover: AnchoredPopover): boolean {
  if ((popover.side ?? 'bottom') !== 'bottom') return false;
  return sized.has(popover) || popover.style.getPropertyValue('--max-height') === '';
}

/** Sizes every anchored list and menu as it opens on `target`; the returned function stops. */
export function openPopoversWhereTheyFit(target: Document): () => void {
  const onWillPresent = (event: Event): void => {
    const popover = event.target as AnchoredPopover;
    const anchor = anchorOf(popover);
    if (!anchor || !placedByIonic(popover)) return;
    const room = roomBeside(anchor, popover.classList.contains('select-popover') ? SELECT_EDGE : MENU_EDGE);
    if (room <= 0) return;
    popover.style.setProperty('--max-height', `${room}px`);
    sized.add(popover);
  };
  target.addEventListener('ionPopoverWillPresent', onWillPresent, true);
  return () => target.removeEventListener('ionPopoverWillPresent', onWillPresent, true);
}
