// Safari keeps, for each component on screen, the styles it has worked out, and finds them again by the CSS variables the
// component inherits. An element with CSS variables of its own gets new ones every time it appears if a script has
// written its `style`: nothing kept inside it is ever found again, nor let go. Ionic writes there the `z-index` and
// the safe areas of each `ion-modal`, and that it takes no taps while it closes: every window opened stayed in memory
// (about 2 MB) for as long as the page lived. The patch says the three in the window's own stylesheet, and writes a
// `z-index` only for a window over another one.
import { actionSheetController, alertController, modalController, popoverController } from '@ionic/vue';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

beforeEach(() => (document.body.innerHTML = '<ion-app></ion-app>'));
afterEach(() => (document.body.innerHTML = ''));

async function opened(options: { breakpoints?: number[]; initialBreakpoint?: number } = {}): Promise<HTMLIonModalElement> {
  const modal = await modalController.create({ component: document.createElement('div'), animated: false, ...options });
  await modal.present();
  return modal;
}

/** What is written in the window's `style`. Without the browser's animations, as here, Ionic pauses a sheet's own there. */
const written = (element: HTMLElement): string[] =>
  (element.getAttribute('style') ?? '')
    .split(';')
    .map((rule) => rule.trim())
    .filter((rule) => rule !== '' && !rule.startsWith('animation-play-state'));

/** The rules of the window's own stylesheet that apply to it, as `selector { … }`. */
function ownRules(modal: HTMLElement): string {
  const { ios } = (modal.constructor as unknown as { style: Record<'ios' | 'md', string> }).style;
  return ios;
}

describe('the style a window carries', () => {
  it('is not written on the window when it opens alone', async () => {
    expect(written(await opened())).toEqual([]);
  });

  it('is not even looked at: in Safari that alone gives the window a style written by a script', async () => {
    const modal = await modalController.create({ component: document.createElement('div'), animated: false });
    const style = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'style') ?? Object.getOwnPropertyDescriptor(Element.prototype, 'style');
    let looks = 0;
    Object.defineProperty(modal, 'style', {
      get() {
        looks += 1;
        return style!.get!.call(this);
      },
    });
    await modal.present();
    expect(looks).toBe(0);
  });

  it('is not written while it closes: its stylesheet lets the taps through', async () => {
    const modal = await opened();
    const closing: { style: string[]; marked: boolean }[] = [];
    modal.addEventListener('ionModalWillDismiss', () => closing.push({ style: written(modal), marked: modal.hasAttribute('data-closing') }));
    await modal.dismiss();
    expect(closing).toEqual([{ style: [], marked: true }]);
    expect(modal.hasAttribute('data-closing')).toBe(false);
    expect(ownRules(modal)).toContain(':host([data-closing]){pointer-events:none}');
  });

  it('is not written on a sheet either', async () => {
    expect(written(await opened({ breakpoints: [0, 1], initialBreakpoint: 1 }))).toEqual([]);
  });

  it('says on the window which screen edges it does not touch, and its stylesheet drops their safe area', async () => {
    const sheet = await opened({ breakpoints: [0, 1], initialBreakpoint: 1 });
    expect(sheet.getAttribute('data-off-edges')).toBe('top left right');
    for (const edge of ['top', 'bottom', 'left', 'right']) {
      expect(ownRules(sheet)).toContain(`:host([data-off-edges~="${edge}"]){--ion-safe-area-${edge}:0px}`);
    }
    await sheet.dismiss();
    expect(sheet.hasAttribute('data-off-edges')).toBe(false);
  });

  it('tells the page how far from the top a sheet starts', async () => {
    await opened({ breakpoints: [0, 1], initialBreakpoint: 1 });
    expect(document.documentElement.style.getPropertyValue('--ion-modal-offset-top')).toBe('0px');
  });
});

describe('the order of the windows', () => {
  it('starts where the other windows of Ionic start', async () => {
    expect(ownRules(await opened())).toContain(':host{z-index:20000}');
  });

  it('puts a window over the one it opens on', async () => {
    await opened();
    const second = await opened();
    const third = await opened();
    expect(Number(second.style.zIndex)).toBeGreaterThan(20000);
    expect(Number(third.style.zIndex)).toBeGreaterThan(Number(second.style.zIndex));
  });

  it('puts a window over the popover it opens from', async () => {
    const popover = await popoverController.create({ component: document.createElement('div'), animated: false });
    await popover.present();
    expect(Number((await opened()).style.zIndex)).toBeGreaterThan(Number(popover.style.zIndex));
  });

  it.each([
    ['an alert', () => alertController.create({ animated: false })],
    ['an action sheet', () => actionSheetController.create({ buttons: [], animated: false })],
  ])('puts a window over %s it opens from', async (_layer, create) => {
    const under = await create();
    await under.present();
    expect(Number((await opened()).style.zIndex)).toBeGreaterThan(Number(under.style.zIndex));
  });

  it('does not count what the page keeps ready and has not shown', async () => {
    // A page has its own windows and menus in the document from the start, hidden until they open.
    await modalController.create({ component: document.createElement('div') });
    await popoverController.create({ component: document.createElement('div') });
    expect(written(await opened())).toEqual([]);
  });

  it('forgets its place over another window when it opens again alone', async () => {
    const first = await opened();
    const second = await opened();
    await second.dismiss();
    await first.dismiss();
    document.querySelector('ion-app')!.append(second);
    await second.present();
    expect(written(second)).toEqual([]);
  });

  it('does not count a window that is closing', async () => {
    const closing = await opened();
    // The mark it carries from the moment it starts to close until it has gone, which without animations is an instant.
    closing.setAttribute('data-closing', '');
    expect(written(await opened())).toEqual([]);
  });

  it('starts again once the windows are closed', async () => {
    const first = await opened();
    const second = await opened();
    await second.dismiss();
    await first.dismiss();
    expect(written(await opened())).toEqual([]);
  });
});
