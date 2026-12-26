import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fitTheAppAboveTheKeyboard } from './keyboard-fit';

/** The screen of an iPhone 13 mini with the Hub on its home screen, and its keyboard with the suggestions bar. */
const SCREEN = 762;
const KEYBOARD = 385;

interface StandIn {
  covered: number;
  offsetTop: number;
  scale: number;
}

/** What WebKit on an iPhone tells a page about its keyboard: the window keeps its height, and only the part in view
 *  (`visualViewport`) shrinks, and moves when the page is panned under it. */
function standInViewport(): StandIn & { view: EventTarget } {
  const state: StandIn = { covered: 0, offsetTop: 0, scale: 1 };
  const view = new EventTarget();
  Object.defineProperties(view, {
    height: { get: () => (SCREEN - state.covered) / state.scale },
    width: { get: () => 375 / state.scale },
    offsetTop: { get: () => state.offsetTop },
    scale: { get: () => state.scale },
  });
  Object.defineProperty(window, 'visualViewport', { value: view, configurable: true });
  return Object.assign(state, { view });
}

let screen: ReturnType<typeof standInViewport>;
let app: HTMLElement;
let stop: () => void = () => undefined;

function keyboard(covered: number, offsetTop = 0): void {
  screen.covered = covered;
  screen.offsetTop = offsetTop;
  screen.view.dispatchEvent(new Event('resize'));
}

/** An ion-input with its box, inside the app; scrolling it into view is recorded. */
function field(): { host: HTMLElement; box: HTMLInputElement; scrolled: ScrollIntoViewOptions[] } {
  const host = app.appendChild(document.createElement('ion-input') as unknown as HTMLElement);
  const box = host.appendChild(document.createElement('input'));
  const scrolled: ScrollIntoViewOptions[] = [];
  host.scrollIntoView = (options?: boolean | ScrollIntoViewOptions) => void scrolled.push(options as ScrollIntoViewOptions);
  return { host, box, scrolled };
}

const sizeOf = (el: HTMLElement) => ({ top: el.style.top, bottom: el.style.bottom, height: el.style.height });
const nextFrame = () => vi.advanceTimersToNextFrame();

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(SCREEN);
  screen = standInViewport();
  app = document.body.appendChild(document.createElement('ion-app'));
  stop = fitTheAppAboveTheKeyboard(window);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, 'visualViewport');
  document.body.replaceChildren();
});

describe('fitTheAppAboveTheKeyboard', () => {
  it('while the keyboard covers the bottom of the screen, the app takes only the part above it', () => {
    keyboard(KEYBOARD);

    expect(sizeOf(app)).toEqual({ top: '0px', bottom: 'auto', height: `${SCREEN - KEYBOARD}px` });
  });

  it('follows the part in view when the page is panned under the keyboard', () => {
    keyboard(KEYBOARD, 120);

    expect(sizeOf(app)).toEqual({ top: '120px', bottom: 'auto', height: `${SCREEN - KEYBOARD}px` });

    screen.offsetTop = 0;
    screen.view.dispatchEvent(new Event('scroll'));
    expect(sizeOf(app).top).toBe('0px');
  });

  it('ends at the keyboard at every interface size: its place is written in the page’s own pixels', () => {
    Object.defineProperty(app, 'currentCSSZoom', { value: 1.25, configurable: true });

    keyboard(362, 100);

    expect(sizeOf(app)).toEqual({ top: '80px', bottom: 'auto', height: '320px' });
  });

  it('gives the whole screen back once the keyboard goes', () => {
    keyboard(KEYBOARD);
    keyboard(0);

    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });
  });

  it('brings the field with the cursor into view once the app has shrunk, its label too', () => {
    const { box, scrolled } = field();
    box.focus();

    keyboard(KEYBOARD);
    expect(scrolled, 'not before the app has its new size').toEqual([]);
    nextFrame();

    expect(scrolled).toEqual([{ block: 'nearest' }]);
  });

  it('brings into view a field that takes the cursor while the keyboard is up', () => {
    const first = field();
    const second = field();
    first.box.focus();
    keyboard(KEYBOARD);
    nextFrame();

    second.box.focus();
    nextFrame();

    expect(second.scrolled).toEqual([{ block: 'nearest' }]);
  });

  it('leaves a field alone while no keyboard covers it (a hardware keyboard, a desk)', () => {
    const { box, scrolled } = field();

    box.focus();
    nextFrame();

    expect(scrolled).toEqual([]);
    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });
  });

  it('a zoom is not a keyboard: the app keeps the whole screen', () => {
    screen.scale = 2;
    screen.view.dispatchEvent(new Event('resize'));

    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });
  });

  it("Safari's own bars coming and going are not a keyboard either", () => {
    keyboard(80);

    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });
  });

  it('stops following the keyboard when told, and gives the screen back', () => {
    keyboard(KEYBOARD);
    stop();
    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });

    keyboard(KEYBOARD);
    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });
  });

  it('does nothing where the browser does not tell the part in view', () => {
    stop();
    Reflect.deleteProperty(window, 'visualViewport');
    stop = fitTheAppAboveTheKeyboard(window);

    expect(sizeOf(app)).toEqual({ top: '', bottom: '', height: '' });
  });
});
