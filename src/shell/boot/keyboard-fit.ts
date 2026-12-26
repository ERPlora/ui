// The on-screen keyboard of a phone or a tablet, and the field being typed in. On an iPhone, an iPad and in Chrome on
// Android it covers the bottom of the page: the window keeps its height and only the part in view (`visualViewport`)
// gets shorter. A field in the lower half of a form stayed behind it, in a window and in a page, and its form had no
// room left to scroll it up. While the keyboard is up, the app takes only the part of the screen it leaves, as
// Capacitor's keyboard plugin does in an iOS app with `resize: 'ionic'`, so every scrolling box ends at the keyboard. In
// the Android app the window itself shrinks, and the app with it. Either way the field with the cursor is scrolled into
// view in its own box. Ionic's own help is off there (`createShell`): it guesses a keyboard of 290 px, keeps that much
// room under the page until the cursor leaves the field, also once the keyboard has gone, and moves only the page, not
// a panel that scrolls inside it.
import { isPlatform } from '@ionic/vue';

import { cssZoomOf } from '../css-zoom';

/** Less than this is the browser's own bars, never a keyboard (Ionic's own threshold). */
const KEYBOARD_MIN_PX = 150;
const FIELD = 'ion-input, ion-textarea, ion-searchbar';
const SIZE = ['top', 'bottom', 'height'] as const;

/** The devices where Ionic would help with the keyboard. */
export const opensAKeyboardOnScreen = (win: Window): boolean => isPlatform(win, 'ios') || isPlatform(win, 'android');

const typing = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !el.readOnly) || (el instanceof HTMLElement && el.isContentEditable);

/** Follows the keyboard until the returned function is called, which gives the app the whole screen back. */
export function fitTheAppAboveTheKeyboard(win: Window): () => void {
  const view = win.visualViewport;
  if (!view) return () => undefined;
  const doc = win.document;
  let up = false;
  /** The window with no keyboard: the tallest it has been since the screen was last turned. */
  let whole = { width: 0, height: 0 };

  const bringIntoView = (): void => {
    const box = doc.activeElement;
    if (!up || !typing(box)) return;
    win.requestAnimationFrame(() => (box.closest<HTMLElement>(FIELD) ?? box).scrollIntoView({ block: 'nearest' }));
  };

  const fit = (): void => {
    const app = doc.querySelector<HTMLElement>('ion-app');
    const inView = view.height * view.scale;
    whole = { width: win.innerWidth, height: Math.max(win.innerHeight, win.innerWidth === whole.width ? whole.height : 0) };
    up = whole.height - inView > KEYBOARD_MIN_PX;
    if (!app) return;
    if (win.innerHeight - inView <= KEYBOARD_MIN_PX) {
      SIZE.forEach((side) => app.style.removeProperty(side));
      return;
    }
    const zoom = cssZoomOf(app);
    app.style.top = `${view.offsetTop / zoom}px`;
    app.style.bottom = 'auto';
    app.style.height = `${view.height / zoom}px`;
  };

  const onResize = (): void => {
    fit();
    bringIntoView();
  };

  fit();
  view.addEventListener('resize', onResize);
  view.addEventListener('scroll', fit);
  doc.addEventListener('focusin', bringIntoView);
  return () => {
    view.removeEventListener('resize', onResize);
    view.removeEventListener('scroll', fit);
    doc.removeEventListener('focusin', bringIntoView);
    up = false;
    const app = doc.querySelector<HTMLElement>('ion-app');
    SIZE.forEach((side) => app?.style.removeProperty(side));
  };
}
