// What the toast stack's tests put in place of `useToastAnchor` (`vi.mock('../../shell/toast-anchor', …)`): the bar
// the stack sits above, set by hand. A test puts a bar in it, or none, and `triggerRef(anchorBar)` is a read of the same bar.
import { shallowRef } from 'vue';

export const anchorBar = shallowRef<HTMLElement | undefined>();

export const useToastAnchor = () => anchorBar;

/** The screen settles a frame after a toast comes. */
export const screenSettled = (): Promise<void> => new Promise((frame) => requestAnimationFrame(() => frame()));
