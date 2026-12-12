// Where the bottom stack of toasts sits clear of the controls of the screen: a toast over a button takes the tap meant for
// the button. What lies under the stack is read as the browser hit-tests a tap there, with the toasts left out, so a
// control hidden behind a dialog, scrolled out of its box or under another layer does not count.

/** Room between the stack and a control below it. */
export const CLEARANCE_GAP_PX = 12;

/** Whatever a tap acts on: native and Ionic controls, ARIA widgets and anything that takes the focus (a row that opens). */
const CONTROLS = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'ion-button',
  'ion-back-button',
  'ion-menu-button',
  'ion-fab-button',
  'ion-tab-button',
  'ion-segment-button',
  'ion-item[button]',
  'ion-item[href]',
  'ion-input',
  'ion-textarea',
  'ion-select',
  'ion-searchbar',
  'ion-toggle',
  'ion-checkbox',
  'ion-radio',
  'ion-range',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radio"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** How far apart the points a band is read at are: under the smallest control a person can tap. */
const ROW_STEP_PX = 8;
const COLUMN_STEP_PX = 16;

/** The stack as wide as it shows (`left`–`right`) and as high as it stands collapsed, and the room it may stand in: its
 *  foot no lower than `floor` and its top no higher than `ceiling`. */
export interface StackRoom {
  left: number;
  right: number;
  height: number;
  floor: number;
  ceiling: number;
}

/** The control a tap at (`x`, `y`) would reach once the toasts are left out, if any. */
function controlAt(x: number, y: number, toasts: readonly Element[]): Element | undefined {
  const under = document.elementsFromPoint(x, y).find((el) => !toasts.some((toast) => toast.contains(el)));
  return under?.closest(CONTROLS) ?? undefined;
}

/** The lowest control under the stack with its foot at `bottom`, read from its foot up, every step across it and at its
 *  right edge. */
function controlUnder(room: StackRoom, bottom: number, toasts: readonly Element[]): Element | undefined {
  const xs: number[] = [];
  for (let x = room.left + 1; x < room.right - 1; x += COLUMN_STEP_PX) xs.push(x);
  xs.push(room.right - 1);
  for (let y = bottom - 1; y > bottom - room.height; y -= ROW_STEP_PX) {
    const control = xs.map((x) => controlAt(x, y, toasts)).find(Boolean);
    if (control) return control;
  }
  return undefined;
}

/**
 * The lowest foot for the stack, at its floor or above it, where it covers no control of the screen: under a control it
 * rises above it, leaving {@link CLEARANCE_GAP_PX}, and reads again. `undefined` when it would pass its ceiling first: a
 * screen covered in controls (a form that fills a phone) has no room for it.
 */
export function clearFloor(room: StackRoom, toasts: readonly Element[]): number | undefined {
  for (let bottom = room.floor; bottom - room.height >= room.ceiling; ) {
    const control = controlUnder(room, bottom, toasts);
    if (!control) return bottom;
    bottom = Math.min(bottom - ROW_STEP_PX, control.getBoundingClientRect().top - CLEARANCE_GAP_PX);
  }
  return undefined;
}
