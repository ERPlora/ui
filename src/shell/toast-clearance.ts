// Where a notice of the shell (a stack of toasts, the card of a new notice) sits clear of the controls of the screen: a
// notice over a button takes the tap meant for the button. What lies under it is read as the browser hit-tests a tap
// there, with the notice and a dialog on its way out left out, so a control hidden behind a dialog, scrolled out of its
// box or under another layer does not count.

import { isLeaving } from './leaving-dialog';

/** Room between the stack and a control below it. */
export const CLEARANCE_GAP_PX = 12;

/** How far a notice moves from its edge to clear the controls under it: past a bar of buttons or a floating button at
 *  its edge, never towards the middle of the screen. Further than that it keeps its place and lets taps through. */
export const SHORT_STRETCH_PX = 120;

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

/** How far apart the points the screen is read at are: under the smallest control a person can tap. */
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

/** The control a tap on a row would reach somewhere across the stack. */
type RowReader = (y: number) => Element | undefined;

/** What a tap on a row would reach once the toasts are left out, every step across the stack and at its right edge. */
function rowReader(room: StackRoom, toasts: readonly Element[]): RowReader {
  const xs: number[] = [];
  for (let x = room.left + 1; x < room.right - 1; x += COLUMN_STEP_PX) xs.push(x);
  xs.push(room.right - 1);
  const controlAt = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => !toasts.some((toast) => toast.contains(el)) && !isLeaving(el))?.closest(CONTROLS) ?? undefined;
  return (y) => {
    for (const x of xs) {
      const control = controlAt(x, y);
      if (control) return control;
    }
    return undefined;
  };
}

/** A control under the stack standing `at`, if any: read on its two edges and every step between them. */
function controlUnder(room: StackRoom, at: number, row: RowReader): Element | undefined {
  const [from, to] = room.edge === 'bottom' ? [at - room.height, at] : [at, at + room.height];
  for (let y = from + 1; y < to - 1; y += ROW_STEP_PX) {
    const control = row(y);
    if (control) return control;
  }
  return row(to - 1);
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
 * it moves past it and reads again. `undefined` when it would pass its limit first: a screen covered in controls (a form
 * that fills a phone) has no room for it.
 */
export function clearOfControls(room: StackRoom, toasts: readonly Element[]): number | undefined {
  const fits = (at: number) => (room.edge === 'bottom' ? at - room.height >= room.limit : at + room.height <= room.limit);
  const row = rowReader(room, toasts);
  for (let at = room.start; fits(at); ) {
    const control = controlUnder(room, at, row);
    if (!control) return at;
    at = past(room, at, control);
  }
  return undefined;
}

/** A notice where it would stand on its edge, before it moves clear of the controls under it. */
export type NoticeRoom = Omit<StackRoom, 'limit'>;

/** Where a notice stands (`at`, as `start` of its room), and whether it found no room and lets taps through. */
export interface Placement {
  at: number;
  seeThrough: boolean;
}

/**
 * Where a notice stands clear of the controls under it, reading the screen without `own` (its own elements): within a
 * short stretch of where it would stand and never past `middle`, the half of the window of the other edge. With no room
 * there it keeps its place and lets a tap through to the screen, but on its own buttons.
 */
export function placeClearOfControls(room: NoticeRoom, middle: number, own: readonly Element[]): Placement {
  const reach = SHORT_STRETCH_PX + room.height;
  const limit = room.edge === 'top' ? Math.min(middle, room.start + reach) : Math.max(middle, room.start - reach);
  const clear = clearOfControls({ ...room, limit }, own);
  return clear === undefined ? { at: room.start, seeThrough: true } : { at: clear, seeThrough: false };
}
