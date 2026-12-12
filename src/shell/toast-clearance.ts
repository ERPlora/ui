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

/** The stack as wide as it shows (`left`–`right`) and as high as it stands collapsed, the edge it stands on, where it
 *  would stand there (`start`: its foot at the bottom edge, its top at the top edge) and how far in it may go (`limit`). */
export interface StackRoom {
  edge: 'bottom' | 'top';
  left: number;
  right: number;
  height: number;
  start: number;
  limit: number;
}

/** The control a tap at (`x`, `y`) would reach once the toasts are left out, if any. */
function controlAt(x: number, y: number, toasts: readonly Element[]): Element | undefined {
  const under = document.elementsFromPoint(x, y).find((el) => !toasts.some((toast) => toast.contains(el)));
  return under?.closest(CONTROLS) ?? undefined;
}

/** The control under the stack standing `at`, the nearest to its edge first, read every step across it and at its
 *  right edge. */
function controlUnder(room: StackRoom, at: number, toasts: readonly Element[]): Element | undefined {
  const xs: number[] = [];
  for (let x = room.left + 1; x < room.right - 1; x += COLUMN_STEP_PX) xs.push(x);
  xs.push(room.right - 1);
  const inward = room.edge === 'bottom' ? -1 : 1;
  for (let step = 1; step < room.height; step += ROW_STEP_PX) {
    const control = xs.map((x) => controlAt(x, at + inward * step, toasts)).find(Boolean);
    if (control) return control;
  }
  return undefined;
}

/** Where the stack stands next, past `control`, leaving {@link CLEARANCE_GAP_PX}: above it at the bottom edge, below
 *  it at the top. */
function past(room: StackRoom, at: number, control: Element): number {
  const box = control.getBoundingClientRect();
  return room.edge === 'bottom'
    ? Math.min(at - ROW_STEP_PX, box.top - CLEARANCE_GAP_PX)
    : Math.max(at + ROW_STEP_PX, box.bottom + CLEARANCE_GAP_PX);
}

/**
 * Where the stack stands nearest its edge, at its start or further in, covering no control of the screen: over a control
 * it moves past it and reads again. `undefined` when it would pass its limit first: a screen covered in controls (a
 * form that fills a phone) has no room for it.
 */
export function clearOfControls(room: StackRoom, toasts: readonly Element[]): number | undefined {
  const fits = (at: number) => (room.edge === 'bottom' ? at - room.height >= room.limit : at + room.height <= room.limit);
  for (let at = room.start; fits(at); ) {
    const control = controlUnder(room, at, toasts);
    if (!control) return at;
    at = past(room, at, control);
  }
  return undefined;
}
