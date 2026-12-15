// When a tap changes the layout at once (the filters panel opening or closing beside the list), the second tap of a
// double tap lands on whatever moved under the finger: the next page, a row's action. For the span of a double tap,
// a tap on the spot of the one that moved the layout is swallowed before it reaches anything, as Ionic's click block
// does during a page transition.
import { onBeforeUnmount, onMounted, watch } from 'vue';

/** The longest a double tap or a double click lasts: Windows' default double-click time. */
export const DOUBLE_TAP_MS = 500;
/** How far apart, in CSS pixels, the two taps of a double tap may fall: Android's double-tap slop (100 dp). */
export const DOUBLE_TAP_SLOP = 100;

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
    const tap = { x: ev.clientX, y: ev.clientY, at: performance.now() };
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
