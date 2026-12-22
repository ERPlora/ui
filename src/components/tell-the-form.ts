/** The value of `control` changed with no keystroke (a tap, a choice): the form around it hears a native `input`, as from a
 *  typed field, so FormModal and useFormRefusal take away what that change may have corrected. */
export function tellTheForm(control: Element | null | undefined): void {
  control?.dispatchEvent(new Event('input', { bubbles: true }));
}
