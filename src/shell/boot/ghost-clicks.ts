// A tablet often repeats a tap, and the repeat lands where the first one did, whatever the screen put there in between:
// the backdrop of a sheet that shrank, the next row of a list that moved up, or the very button the first tap turned
// into another one («Close session» that now says «Close anyway», a bin that now says «Tap again to delete»). For the
// span of a double tap, a tap on the spot of the last one that lands on another control than that one did, or on the
// same control saying something else, is stopped before any handler sees it, as the click busters of touch browsers
// do. A repeat on the same control that still says the same (a till tile, a stepper's «+») goes through, and so does
// one on a control that counts its taps on its own face («Cheese × 2») and says so with `data-counts-taps`, as a control
// opts out of FastClick's click buster with `needsclick`. A mouse does not repeat a click by itself, but many people
// double-click out of habit: the second click of a double click, as the browser counts it, is weighed the same way, and
// so is a pen's.
import { DOUBLE_TAP_MS, DOUBLE_TAP_SLOP } from '../../components/DataTable/useDoubleTapShield';

/** The elements a tap can focus: what a tap is for is the first of them on its way in, as the browser picks it. */
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';

/** What presses a control with a pointer; a key's click (a `pointerType` of its own: none) is never a repeat. */
const POINTERS = new Set(['touch', 'pen', 'mouse']);

/** A control that counts its taps on its own face, or what holds it. */
const COUNTS_TAPS = '[data-counts-taps]';

interface Tap {
  x: number;
  y: number;
  at: number;
  control: Element | null;
  says: string;
}

/** A touch repeats a tap on the same spot before a double tap has passed; a mouse or a pen repeats its click only as the
 *  browser counts a double click, with the person's own double-click speed. */
function repeats(click: PointerEvent, tap: Tap, last: Tap | null): boolean {
  if (!last) return false;
  if (click.pointerType !== 'touch') return click.detail > 1;
  return tap.at - last.at < DOUBLE_TAP_MS && Math.hypot(tap.x - last.x, tap.y - last.y) <= DOUBLE_TAP_SLOP;
}

const controlOf = (event: Event): Element | null =>
  event.composedPath().find((node): node is Element => node instanceof Element && node.matches(FOCUSABLE)) ?? null;

/** What a control tells whoever taps it: its name, its title and its text. A button Ionic paints inside a shadow root
 *  says it on the element the page wrote, where Ionic leaves the title and takes the name inside when it first paints.
 *  A control that counts its taps says nothing that a tap changes. */
function saysOf(control: Element | null): string {
  if (!control) return '';
  const root = control.getRootNode();
  const written = root instanceof ShadowRoot ? root.host : control;
  if (written.closest(COUNTS_TAPS)) return '';
  return [written.getAttribute('aria-label'), written.getAttribute('title'), written.textContent].join('\n');
}

/** Stops every touch on `target` that repeats the last one onto another control, or onto the same one once it says
 *  something else; the returned function stops guarding. */
export function stopGhostClicks(target: Document): () => void {
  let last: Tap | null = null;

  const onClick = (event: Event): void => {
    const click = event as PointerEvent;
    if (!POINTERS.has(click.pointerType)) return;
    const control = controlOf(click);
    // When the finger touched, not when the page got to it: a page busy with the first tap attends the repeat late.
    const tap: Tap = { x: click.clientX, y: click.clientY, at: click.timeStamp, control, says: saysOf(control) };
    // The click a label hands on to its field carries the time of the tap that made it: the same tap, not a repeat.
    if (tap.at === last?.at) return;
    if (repeats(click, tap, last) && (tap.control !== last?.control || tap.says !== last?.says)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    last = tap;
  };
  target.addEventListener('click', onClick, true);
  return () => target.removeEventListener('click', onClick, true);
}
