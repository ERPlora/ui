// Ionic opens a popover under the button or field it is anchored to and, when the whole list does not fit there, over
// it only if the whole list fits over it; otherwise it squeezes the list into what is left under it. A long dropdown
// list on the last field of a dialog came out as a strip of one or two rows at the screen's foot, and the eight
// actions of an appointment's «⋮», low on a phone, as a box with only «Edit» in sight. As a native <select> does, the
// list here is as tall as the larger side has room for: Ionic then opens it under its anchor if it fits there, and over
// it otherwise, scrolling inside. On a desktop Ionic draws a line around the list, past the height it is given, and a
// list as tall as the room over its anchor no longer fitted there by those pixels: it went back to a strip under it.
import { cssZoomOf } from '../css-zoom';

/** Kept between a list and the screen's edge, over its anchor and under it. */
interface Edges {
  above: number;
  below: number;
}
/** A dropdown's list is as wide as its field and Ionic keeps no margin for it: this is only the air under its label. */
const SELECT_EDGES: Edges = { above: 32, below: 32 };
/** A menu keeps Ionic's own margins. Over its button, 25 px of safe area, 5 of padding and the 10 of its arrow, so it
 *  always fits there when that side is given; under it, the arrow and the padding, as far down as Ionic takes it. */
const MENU_EDGES: Edges = { above: 40, below: 15 };

type AnchoredPopover = HTMLElement & { side?: string; event?: { target?: unknown; detail?: { ionShadowTarget?: unknown } } };

/** The popovers whose height is written here: the next time one opens, it is measured again. */
const sized = new WeakSet<HTMLElement>();

/** The element the popover opens against, as Ionic finds it: the one the click names, else the one it landed on. */
function anchorOf(popover: AnchoredPopover): Element | null {
  const anchor = popover.event?.detail?.ionShadowTarget ?? popover.event?.target;
  return anchor instanceof Element ? anchor : null;
}

/** The room on the larger side of `anchor` for a list inside `frame`, in the page's CSS pixels: what the browser
 *  measures comes in screen pixels, scaled by the interface size. */
function roomBeside(anchor: Element, edges: Edges, frame: number): number {
  const zoom = cssZoomOf(anchor);
  const box = anchor.getBoundingClientRect();
  const screen = anchor.ownerDocument.defaultView?.innerHeight ?? 0;
  const above = box.top / zoom - edges.above;
  const below = (screen - box.bottom) / zoom - edges.below;
  return Math.floor(Math.max(above, below) - frame);
}

/** The line Ionic draws around the list, over it and under it, in CSS pixels: on a desktop only (`popover-desktop`). */
function frameOf(popover: AnchoredPopover): number {
  const content = popover.shadowRoot?.querySelector('.popover-content');
  if (!content) return 0;
  const style = getComputedStyle(content);
  return (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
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
    const edges = popover.classList.contains('select-popover') ? SELECT_EDGES : MENU_EDGES;
    const room = roomBeside(anchor, edges, frameOf(popover));
    if (room <= 0) return;
    popover.style.setProperty('--max-height', `${room}px`);
    sized.add(popover);
  };
  target.addEventListener('ionPopoverWillPresent', onWillPresent, true);
  return () => target.removeEventListener('ionPopoverWillPresent', onWillPresent, true);
}
