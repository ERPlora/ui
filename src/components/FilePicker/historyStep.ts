// What a picker opens over the screen is a step of the history: the system Back closes it instead of leaving the
// screen, and closing it another way takes the step back. The step is a parameter of the address, as the dialogs of a
// list take theirs, so the router and Ionic see an ordinary change of the address.
import { inject, watch } from 'vue';
import { routeLocationKey, routerKey } from 'vue-router';

/** The parameter of the address while a picker is open. */
export const HISTORY_STEP = 'attach';

/** While `isOpen` is true the address has its step; Back calls `close`. Without a router, nothing is added. */
export function useHistoryStep(isOpen: () => boolean, close: () => void): void {
  const router = inject(routerKey, null);
  const route = inject(routeLocationKey, null);
  if (!router || !route) return;
  let stepped = false;

  watch(isOpen, (open) => {
    if (open && !stepped) {
      stepped = true;
      void router.push({ query: { ...route.query, [HISTORY_STEP]: '1' }, hash: route.hash }).then((failure) => {
        if (failure) stepped = false;
      });
    } else if (!open && stepped) {
      stepped = false;
      router.back();
    }
  });

  watch(
    () => route.query[HISTORY_STEP],
    (step) => {
      if (step !== undefined || !stepped) return;
      stepped = false;
      close();
    },
  );
}
