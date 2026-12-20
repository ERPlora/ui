// A native `<button disabled>` never fires a click. An `ion-button` turned off still does until Ionic paints it
// disabled on its next render, a frame later or more on a busy tablet, so a second quick tap on a button bound to
// `:disabled="pending"` ran its command twice. And a tablet busy with that command attends the second tap of a double
// tap late, once the command is done and the button is on again, so it ran twice all the same. The shell stops both
// before any handler sees them: a tap on a button that is off, and a tap that repeats one that started an action,
// touched within a double tap of it with no other click in between. A tap started an action when it turned its button
// off, when the button is an action of a list row, which some pages leave on while it runs (not the row's «⋮», which
// opens a menu), or when it was said so (`tapStartedAnAction`): the API client says it of every command it sends, and
// bringing or saving a file says it too, so a button left on while its action runs is covered all the same. A button
// whose tap only reads takes every repeated tap, and so does a control tapped again on purpose, even when its tap
// sends a command or its page turns it off while each figure is saved: a stepper, whoever taps «+» twice wants two
// more, and what says so with `data-counts-taps` (a till tile, each tap adds the product once more).
import { DOUBLE_TAP_MS } from '../../components/DataTable/useDoubleTapShield';

type MaybeButton = EventTarget & Partial<Pick<Element, 'tagName' | 'closest' | 'hasAttribute' | 'shadowRoot'>> & { disabled?: boolean };

/** Where `DataTable` puts a row's actions, never a control tapped again on purpose. */
const ROW_ACTIONS = '.data-table__actions';

/** A `QuantityStepper`, or a control that says it is tapped again on purpose (or what holds it). */
const TAPPED_AGAIN = '.ep-quantity, [data-counts-taps]';

/** It opens a menu (a row's «⋮») and starts nothing. Ionic moves the attribute to the button it paints inside. */
const opensMenu = (button: MaybeButton): boolean =>
  button.hasAttribute?.('aria-haspopup') === true || button.shadowRoot?.querySelector('[aria-haspopup]') != null;

const isRowAction = (button: MaybeButton): boolean => button.closest?.(ROW_ACTIONS) != null && !opensMenu(button);

const isButton = (node: MaybeButton): boolean => node.tagName === 'ION-BUTTON';

/** A plain button or a link (a file of a message): only its page says that a tap on it started an action. */
const isPlainButton = (node: MaybeButton): boolean => node.tagName === 'BUTTON' || node.tagName === 'A';

/** A click made by code and nobody's tap: the one an `ion-button type="submit"` makes, for each tap on it, on a hidden
 *  button of its form, or a page's on its own link to save a file. */
const isMadeByCode = (event: Event): boolean => !event.isTrusted && (event as MouseEvent).detail === 0;

const isDisabledButton = (node: MaybeButton): boolean => isButton(node) && node.disabled === true;

/** A tap that reached a button: when the finger touched it and whether it started an action. */
interface Tap {
  button: MaybeButton;
  at: number;
  startedAction: boolean;
}

/** Marks the tap that the guard installed last is attending, or attended last. */
let markTheLastTap: () => void = () => undefined;

/** Says that the tap the page is attending started an action that leaves its button on: bringing or saving a file. Its
 *  quick repeat on the same button is then one tap, as on a button that turns off. */
export function tapStartedAnAction(): void {
  markTheLastTap();
}

/** Stops every click on or inside a disabled `ion-button` of `target`, and every quick repeat of a tap that started an
 *  action; the returned function stops guarding. */
export function stopClicksOnDisabledButtons(target: Document): () => void {
  let last: Tap | null = null;

  // By when the finger touched, not when the page got to it: a page busy with the action attends the repeat late.
  const repeatsTheLast = (button: MaybeButton, event: Event): boolean =>
    last !== null && last.button === button && last.startedAction && event.timeStamp - last.at < DOUBLE_TAP_MS;

  const onClick = (event: Event): void => {
    const path = event.composedPath() as MaybeButton[];
    const ionButton = path.find(isButton);
    const button = ionButton ?? path.find(isPlainButton);
    if (path.some(isDisabledButton) || (button && repeatsTheLast(button, event))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (!ionButton && isMadeByCode(event)) return;
    // A click anywhere else ends the double tap: the next tap on the button is one of its own.
    last = null;
    if (!button || button.closest?.(TAPPED_AGAIN)) return;
    const tap: Tap = { button, at: event.timeStamp, startedAction: isRowAction(button) };
    last = tap;
    if (!ionButton) return;
    // Runs after the button's own handler, and the microtask after it after Vue has applied `:disabled="pending"`.
    const judge = (): void =>
      queueMicrotask(() => {
        if (button.disabled === true) tap.startedAction = true;
      });
    button.addEventListener('click', judge, { once: true });
  };
  const mark = (): void => {
    if (last) last.startedAction = true;
  };
  markTheLastTap = mark;
  target.addEventListener('click', onClick, true);
  return () => {
    target.removeEventListener('click', onClick, true);
    if (markTheLastTap === mark) markTheLastTap = () => undefined;
  };
}
