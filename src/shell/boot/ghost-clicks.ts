// A tablet often repeats a tap, and the repeat lands where the first one did, whatever the screen put there in between:
// the backdrop of a sheet that shrank, the next row of a list that moved up. For the span of a double tap, a tap on the
// spot of the last one that lands on another control than that one did is stopped before any handler sees it, as the
// click busters of touch browsers do. A repeat on the same control (a till tile, a stepper) goes through.
import { DOUBLE_TAP_MS, DOUBLE_TAP_SLOP } from '../../components/DataTable/useDoubleTapShield';

/** The elements a tap can focus: what a tap is for is the first of them on its way in, as the browser picks it. */
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';

interface Tap {
  x: number;
  y: number;
  at: number;
  control: Element | null;
}

const controlOf = (event: Event): Element | null =>
  event.composedPath().find((node): node is Element => node instanceof Element && node.matches(FOCUSABLE)) ?? null;

/** Stops every touch on `target` that repeats the last one onto another control; the returned function stops guarding. */
export function stopGhostClicks(target: Document): () => void {
  let last: Tap | null = null;

  const onClick = (event: Event): void => {
    const click = event as PointerEvent;
    if (click.pointerType !== 'touch') return;
    // When the finger touched, not when the page got to it: a page busy with the first tap attends the repeat late.
    const tap: Tap = { x: click.clientX, y: click.clientY, at: click.timeStamp, control: controlOf(click) };
    // The click a label hands on to its field carries the time of the tap that made it: the same tap, not a repeat.
    if (tap.at === last?.at) return;
    const repeat = last !== null && tap.at - last.at < DOUBLE_TAP_MS && Math.hypot(tap.x - last.x, tap.y - last.y) <= DOUBLE_TAP_SLOP;
    if (repeat && tap.control !== last?.control) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    last = tap;
  };
  target.addEventListener('click', onClick, true);
  return () => target.removeEventListener('click', onClick, true);
}
