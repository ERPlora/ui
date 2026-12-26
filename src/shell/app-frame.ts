/**
 * The part of the screen the app takes, in screen pixels: the box its lists, dialogs and notices are placed in. It is
 * the whole window but in the browser of a phone or a tablet with the on-screen keyboard up, where the app ends at the
 * keyboard and the window keeps its height (`boot/keyboard-fit.ts`): a `bottom` counted from the window lands higher by the
 * keyboard's height. A page without the app places them in the window.
 */
export function appFrame(): { top: number; bottom: number } {
  const app = document.querySelector('ion-app')?.getBoundingClientRect();
  return app ? { top: app.top, bottom: app.bottom } : { top: 0, bottom: window.innerHeight };
}
