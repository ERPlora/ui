// Where the bottom stack of toasts sits: above the bottom bar of the screen on view (the section tabbar of AppPage or
// a view's own `ion-footer`), or above the buttons at the foot of an open dialog, so it never covers them. The top stack
// takes no anchor.
import { onScopeDispose, shallowRef, triggerRef, watch } from 'vue';
import type { Ref, ShallowRef } from 'vue';

import { appFrame } from './app-frame';
import { DIALOGS, isLeaving } from './leaving-dialog';
import type { Toast } from './toast-store';

/** Not a bar of the screen on view: a page left behind in the stack, a closed overlay, the side
 *  menu, or what Ionic hides from assistive tech while a dialog is open. */
const NOT_ON_VIEW = '.ion-page-hidden, .overlay-hidden, ion-menu, [aria-hidden="true"], [inert]';

/** A screen's or a dialog's bottom bar: Ionic's footer, the buttons of a FormModal, and an action sheet, all buttons. */
const BOTTOM_BARS = 'ion-footer, .ep-form-modal__footer, ion-action-sheet .action-sheet-wrapper';

/** How far up the collapsed bottom stack reaches from the foot of the app: a dialog's bar lower down is under it. */
const STACK_REACH_PX = 100;

/** The bottom bar of the screen on view; `undefined` when the screen has none, and the stack keeps the bottom edge. */
export function toastAnchor(): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(BOTTOM_BARS)].reverse().find((bar) => isOnView(bar) && underStack(bar));
}

/** A page's bar is at its foot; a dialog's, only in a sheet from the bottom, not in a card in the middle of the screen. */
function underStack(bar: HTMLElement): boolean {
  return !bar.closest(DIALOGS) || bar.getBoundingClientRect().bottom > appFrame().bottom - STACK_REACH_PX;
}

/** Whether `el` belongs to the screen on view and is painted; a dialog that is closing takes what it holds with it. */
export function isOnView(el: HTMLElement): boolean {
  return !el.closest(NOT_ON_VIEW) && !isLeaving(el) && painted(el);
}

/** Painted: a footer hidden by CSS (immersive mode) measures 0s, and the stack would sit off the screen.
 *  `checkVisibility` where the webview has it (Safari 17.4+), else its boxes. */
function painted(el: HTMLElement): boolean {
  return typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getClientRects().length > 0;
}

/** A page's dialog to Ionic: opened by its `isOpen`, unless a controller made it. */
type Dialog = HTMLElement & Pick<HTMLIonModalElement, 'isOpen' | 'hasController' | 'onWillDismiss' | 'onDidDismiss'>;

/** The longest a toast waits for a dialog set to close to give the page back: one that never lets go (a `canDismiss`
 *  that says no) does not keep the notice, which then shows where it can. */
const CLOSING_DIALOG_WAIT_MS = 2000;

/** The page's dialogs set to close (`isOpen` false) that have not given the page back yet. */
function closingDialogs(): Dialog[] {
  return [...document.querySelectorAll<Dialog>(DIALOGS)].filter(
    (dialog) => !dialog.hasController && !dialog.isOpen && !dialog.classList.contains('overlay-hidden') && !isLeaving(dialog),
  );
}

/** Once `dialog` has given the page back: when it starts to close (its `willDismiss`, Ionic drops the outlet's
 *  `aria-hidden` just before). */
function pageBackFrom(dialog: Dialog): Promise<void> {
  return new Promise((back) => {
    const done = (): void => {
      clearTimeout(timer);
      back();
    };
    const timer = setTimeout(done, CLOSING_DIALOG_WAIT_MS);
    void dialog.onWillDismiss().then(done);
    void dialog.onDidDismiss().then(done);
  });
}

/**
 * Once the screen a toast shows on is the one on view. A notice is often asked in the same breath as what changes the
 * screen — a dialog set to close, a page just pushed —, so that has run (the next frame) and, when a dialog is closing,
 * the dialog has given the page back: Ionic lets a dialog go only when its own lock is free (~300 ms after
 * `open = false` back from a payment), and until then the page and its bar stay hidden behind it.
 */
export async function screenSettled(): Promise<void> {
  await new Promise((frame) => requestAnimationFrame(frame));
  await Promise.all(closingDialogs().map(pageBackFrom));
}

/** The bar of the screen the toast shows on, not of the one there when it is asked. */
export async function toastAnchorOnShow(): Promise<HTMLElement | undefined> {
  await screenSettled();
  return toastAnchor();
}

/** What Ionic's dialogs say on the page once one is open, on its way out or gone. */
const DIALOG_EVENTS = ['didPresent', 'willDismiss', 'didDismiss'];

/** Runs `gone` when something the stack was placed by, its bar or a dialog, leaves the screen without a dialog saying so:
 *  a page that takes its window away while it closes. What is taken out of the page measures nothing, a change of size
 *  as any other. */
function createSightWatch(gone: () => void) {
  let followed: readonly HTMLElement[] = [];
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
    if (!followed.every(isOnView)) gone();
  });
  return {
    follow(next: readonly HTMLElement[]): void {
      sizes?.disconnect();
      followed = next;
      for (const el of followed) sizes?.observe(el);
    },
  };
}

/** The bar the stack sits above and the dialogs on view, whose buttons it stands clear of. */
function placedBy(bar: HTMLElement | undefined): HTMLElement[] {
  return [...(bar ? [bar] : []), ...[...document.querySelectorAll<HTMLElement>(DIALOGS)].filter(isOnView)];
}

/**
 * The bar the bottom stack sits above, read again ({@link toastAnchorOnShow}) whenever a toast comes on screen at the
 * bottom edge or, over the toasts on screen, a dialog opens or closes, the window changes size or what it was placed by
 * goes; kept while toasts only leave, so the ones on screen do not jump. Every read is said, also of the same bar: what
 * the screen shows under the stack may have changed.
 */
export function useToastAnchor(bottom: Readonly<Ref<readonly Toast[]>>): Readonly<ShallowRef<HTMLElement | undefined>> {
  const anchor = shallowRef<HTMLElement | undefined>();
  const readAgain = (): void => {
    if (bottom.value.length) void read();
  };
  const sight = createSightWatch(readAgain);
  let over = false;
  const read = async (): Promise<void> => {
    anchor.value = await toastAnchorOnShow();
    triggerRef(anchor);
    sight.follow(over || !bottom.value.length ? [] : placedBy(anchor.value));
  };
  watch(
    bottom,
    (now, before = []) => {
      if (now.some((toast) => !before.includes(toast))) void read();
      if (!now.length) sight.follow([]);
    },
    { immediate: true },
  );
  for (const name of DIALOG_EVENTS) document.addEventListener(name, readAgain);
  window.addEventListener('resize', readAgain);
  onScopeDispose(() => {
    for (const name of DIALOG_EVENTS) document.removeEventListener(name, readAgain);
    window.removeEventListener('resize', readAgain);
    over = true;
    sight.follow([]);
  });
  return anchor;
}
