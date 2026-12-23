// Where the focus goes when a form opens in its dialog.
const FIELDS =
  'ion-input, ion-textarea, ion-select, ion-checkbox, ion-toggle, ion-radio-group, ion-searchbar, input:not([type="hidden"]), textarea';

const isDisabled = (el: Element): boolean =>
  el.hasAttribute('disabled') || (el as HTMLElement & { disabled?: boolean }).disabled === true;

/** Ionic fields focus their native control through `setFocus()`. An `ion-button` has none, and its
 *  host cannot take the focus (no tabindex, a shadow root that does not delegate it): its native
 *  button, the `native` shadow part, takes it, and Enter presses it (ui#73). Anything else, `focus()`. */
function focusElement(el: HTMLElement): void {
  const ionic = el as HTMLElement & { setFocus?: () => Promise<void> };
  if (typeof ionic.setFocus === 'function') void ionic.setFocus();
  else (el.shadowRoot?.querySelector<HTMLElement>('[part~="native"]') ?? el).focus();
}

/** Where a form starts: its marked field, else its first one it can type in, else its way out. */
export function focusFirstField(root: HTMLElement | null): void {
  if (!root) return;
  // `didPresent` lands when the opening animation ends, and the fields already take the focus during
  // it: whoever went to one is typing there, and moving them would drop their text in the first field.
  if (root.contains(document.activeElement)) return;
  const marked = root.querySelector<HTMLElement>('[data-autofocus]');
  const field = marked ?? [...root.querySelectorAll<HTMLElement>(FIELDS)].find((el) => !isDisabled(el));
  const target = field ?? root.querySelector<HTMLElement>('.ep-form-modal__cancel, .ep-form-modal__done');
  if (target) focusElement(target);
}
