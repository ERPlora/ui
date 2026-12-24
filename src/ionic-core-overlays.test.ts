// Ionic hides the screen under a window from a screen reader (`aria-hidden` on the router outlet) and gives it back when
// the last window closes. Ionic alone counts a window as open until its leave animation ends, so two windows closed at
// once each see the other open and nobody gives the screen back (ionic-framework#29396): the patch counts only the ones
// that are not already closing.
import { loadingController } from '@ionic/vue';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let outlet: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = '<ion-app><ion-router-outlet></ion-router-outlet></ion-app>';
  outlet = document.querySelector('ion-router-outlet') as HTMLElement;
});
afterEach(() => (document.body.innerHTML = ''));

async function opened(): Promise<HTMLIonLoadingElement> {
  const window = await loadingController.create({ message: 'Window', animated: false });
  await window.present();
  return window;
}

const hidden = () => outlet.getAttribute('aria-hidden');

describe('the screen under the windows, for a screen reader', () => {
  it('comes back when two windows close at once', async () => {
    const first = await opened();
    const second = await opened();
    expect(hidden()).toBe('true');
    await Promise.all([second.dismiss(), first.dismiss()]);
    expect(hidden()).toBeNull();
    expect(document.body.classList.contains('backdrop-no-scroll')).toBe(false);
  });

  it('stays hidden while one window is still open, and comes back when it closes', async () => {
    const first = await opened();
    const second = await opened();
    await second.dismiss();
    expect(hidden()).toBe('true');
    await first.dismiss();
    expect(hidden()).toBeNull();
  });
});
