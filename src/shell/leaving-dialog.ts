/** Every dialog of Ionic. */
export const DIALOGS = 'ion-modal, ion-popover, ion-alert, ion-action-sheet, ion-loading';

/** Whether `el` is in a dialog on its way out: Ionic says it is no longer `presented` as it gives the page back, and
 *  paints it until it has slid away. */
export function isLeaving(el: Element): boolean {
  const dialog = el.closest<HTMLElement & { presented?: boolean }>(DIALOGS);
  return dialog?.presented === false;
}
