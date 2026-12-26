// On an iPhone or an iPad the on-screen keyboard covers the bottom of the page instead of shrinking it: the window keeps
// its height and only the part in view (`visualViewport`) gets shorter. A field in the lower half of a form stayed
// behind the keyboard, in a window and in a page, and its form had no room left to scroll it up. While the keyboard is
// up, the app takes only the part of the screen it leaves, as Capacitor's keyboard plugin does in an iOS app with
// `resize: 'ionic'`, so every scrolling box ends at the keyboard and the field with the cursor is scrolled into view in
// it. Ionic's own help is off on iOS (`createShell`): it guesses a keyboard of 290 px, shorter than an iPhone's with
// its suggestions bar, and moves the field by that guess.
import { isPlatform } from '@ionic/vue';

import { cssZoomOf } from '../css-zoom';

/** Less than this is the browser's own bars, never a keyboard (Ionic's own threshold). */
const KEYBOARD_MIN_PX = 150;
const FIELD = 'ion-input, ion-textarea, ion-searchbar';
const SIZE = ['top', 'bottom', 'height'] as const;

export const isIos = (win: Window): boolean => isPlatform(win, 'ios');

const typing = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !el.readOnly) || (el instanceof HTMLElement && el.isContentEditable);

/** Follows the keyboard until the returned function is called, which gives the app the whole screen back. */
export function fitTheAppAboveTheKeyboard(win: Window): () => void {
  const view = win.visualViewport;
  if (!view) return () => undefined;
  const doc = win.document;
  let up = false;

  const bringIntoView = (): void => {
    const box = doc.activeElement;
    if (!up || !typing(box)) return;
    win.requestAnimationFrame(() => (box.closest<HTMLElement>(FIELD) ?? box).scrollIntoView({ block: 'nearest' }));
  };

  const fit = (): void => {
    const app = doc.querySelector<HTMLElement>('ion-app');
    const covered = win.innerHeight - view.height * view.scale;
    up = covered > KEYBOARD_MIN_PX;
    if (!app) return;
    if (!up) {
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
