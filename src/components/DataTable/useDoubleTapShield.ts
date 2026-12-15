// When a tap changes the layout at once (the filters panel opening or closing beside the list), the second tap of a
// double tap lands on whatever moved under the finger: the next page, a row's action. For the span of a double tap,
// a tap on the spot of the one that moved the layout is swallowed before it reaches anything, as Ionic's click block
// does during a page transition.
import { onBeforeUnmount, onMounted, watch } from 'vue';

/** The longest a double tap or a double click lasts: Windows' default double-click time. */
export const DOUBLE_TAP_MS = 500;
/** How far apart, in CSS pixels, a repeated tap may fall and still be the same one: the radius of Google's
 *  click buster for ghost clicks. A tap of its own on a control a little further away (the first filter of the panel
 *  just opened beside the funnel) goes through. */
export const DOUBLE_TAP_SLOP = 25;

interface Tap {
  x: number;
  y: number;
  at: number;
}

/** Call from `setup`: `layout` is what moves things under the finger when it changes. */
export function useDoubleTapShield(layout: () => unknown): void {
  let last: Tap | null = null;
  let moved = false;

  function onClick(ev: MouseEvent): void {
    // A click from the keyboard (Enter, Space) has no spot on the screen.
    if (ev.detail === 0) return;
    // When the finger touched, not when the page got to it: a page busy redrawing a list attends the second tap late.
    const tap = { x: ev.clientX, y: ev.clientY, at: ev.timeStamp };
    const repeated = last && tap.at - last.at < DOUBLE_TAP_MS && Math.hypot(tap.x - last.x, tap.y - last.y) <= DOUBLE_TAP_SLOP;
    if (moved && repeated) {
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    last = tap;
    moved = false;
  }

  watch(layout, () => {
    moved = true;
  }, { flush: 'sync' });
  onMounted(() => document.addEventListener('click', onClick, true));
  onBeforeUnmount(() => document.removeEventListener('click', onClick, true));
}
