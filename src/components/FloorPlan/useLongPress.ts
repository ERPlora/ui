import { onScopeDispose } from 'vue';

const HOLD_MS = 500;
/** How far a finger held still may tremble before it is a drag. */
const TREMBLE_PX = 10;

export type LongPressListeners = {
  pointerdown: (event: PointerEvent) => void;
  pointermove: (event: PointerEvent) => void;
  pointerup: () => void;
  pointercancel: () => void;
  contextmenu: (event: MouseEvent) => void;
};

/** Until the person touches or types again, the rest of an answered press does nothing: the browser's own menu, and the
 *  click of the finger lifting, which lands on whatever window opened under it. */
function muteTheRest(): void {
  function mute(event: Event): void {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'click') listen('removeEventListener');
  }
  function next(): void {
    listen('removeEventListener');
  }
  function listen(change: 'addEventListener' | 'removeEventListener'): void {
    for (const type of ['click', 'contextmenu']) window[change](type, mute, true);
    for (const type of ['pointerdown', 'keydown']) window[change](type, next, true);
  }
  listen('addEventListener');
}

/** Safari on iOS never sends `contextmenu`, so a held finger is timed here; where the browser sends it too (Android),
 *  the two are one press. */
export function useLongPress<T>(onHold: (target: T) => void): (target: T) => LongPressListeners {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let from = { x: 0, y: 0 };

  function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  onScopeDispose(cancel);

  return (target) => {
    function answerTouch(): void {
      cancel();
      muteTheRest();
      onHold(target);
    }

    return {
      pointerdown(event) {
        cancel();
        if (event.pointerType !== 'touch' || !event.isPrimary) return;
        from = { x: event.clientX, y: event.clientY };
        timer = setTimeout(answerTouch, HOLD_MS);
      },
      pointermove(event) {
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > TREMBLE_PX) cancel();
      },
      pointerup: cancel,
      pointercancel: cancel,
      contextmenu(event) {
        event.preventDefault();
        if (timer === undefined) onHold(target);
        else answerTouch();
      },
    };
  };
}
