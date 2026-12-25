/** The root font size of Chrome, on an Android phone and on a desk, that the tables' widths in `rem` are drawn for. */
const DEFAULT_ROOT_PX = 16;
/** The root font size of Safari on an iPhone at its default text size: where WebKit supports `-webkit-touch-callout`,
 *  as only iOS does, Ionic gives the page the system's body text (`--ion-dynamic-font`), which is 17px there. */
const IPHONE_DEFAULT_ROOT_PX = 17;
const SYSTEM_BODY_TEXT = '-apple-system-body';

/** What a `rem` is worth when a table decides which columns fit: the root font size over the platform's own default,
 *  in Chrome's px. A larger text size the person picks gives up columns sooner, but an iPhone at its default size
 *  keeps the columns an Android phone of the same width keeps. */
export function columnRemPx(): number {
  const root = getComputedStyle(document.documentElement);
  const rootPx = parseFloat(root.fontSize) || DEFAULT_ROOT_PX;
  const systemBodyText = root.getPropertyValue('--ion-dynamic-font').trim() === SYSTEM_BODY_TEXT && CSS.supports('-webkit-touch-callout', 'none');
  return systemBodyText ? (rootPx * DEFAULT_ROOT_PX) / IPHONE_DEFAULT_ROOT_PX : rootPx;
}
