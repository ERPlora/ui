// Every tap on an arrow of Ionic's calendar moves a month, also two quick ones: Ionic slides to the next month and only
// turns its month once there, so a tap while it slides is held and the calendar takes it once the month has turned.
import { afterEach, describe, expect, it } from 'vitest';

import { countEveryMonthTap, SLIDE_MS } from './monthTaps';

/** A calendar painted as ion-datetime paints its header, with its public parts, and sliding as Ionic does: a tap on an
 *  arrow asks for the month next to the one shown, however many taps come before it gets there (`land`). */
function calendar() {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <button part="month-year-button"><span>0</span></button>
    <button part="navigation-button previous-button" aria-label="Previous month"></button>
    <button part="navigation-button next-button" aria-label="Next month"></button>`;
  document.body.append(host);
  host.addEventListener('click', countEveryMonthTap, true);
  const part = (name: string) => root.querySelector(`[part~="${name}"]`) as HTMLElement;
  let shown = 0;
  let target: number | null = null;
  const asked: string[] = [];
  part('next-button').addEventListener('click', () => {
    asked.push('next');
    target = shown + 1;
  });
  part('previous-button').addEventListener('click', () => {
    asked.push('previous');
    target = shown - 1;
  });
  return {
    host,
    asked,
    shown: () => shown,
    /** A tap on `name` at `at` ms, when the finger touched. */
    tap(name: 'next-button' | 'previous-button' | 'month-year-button', at: number): MouseEvent {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true });
      Object.defineProperty(event, 'timeStamp', { value: at });
      part(name).dispatchEvent(event);
      return event;
    },
    /** Something else of the calendar is painted again while it slides (a day, a button), and whoever watches it hears
     *  it. */
    async repaint(): Promise<void> {
      root.append(document.createElement('span'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    /** The slide is over: the calendar turns to the month it slid to, and whoever watches it hears it. */
    async land(): Promise<void> {
      if (target === null) return;
      shown = target;
      target = null;
      part('month-year-button').querySelector('span')!.textContent = String(shown);
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('countEveryMonthTap', () => {
  it('moves two months for two quick taps on «next month», one slide after the other', async () => {
    const c = calendar();
    c.tap('next-button', 0);
    c.tap('next-button', 150);
    expect(c.asked).toEqual(['next']);
    await c.land();
    expect(c.asked).toEqual(['next', 'next']);
    await c.land();
    await c.land();
    expect([c.asked, c.shown()]).toEqual([['next', 'next'], 2]);
  });

  it('moves three months for three quick taps, and two back for two quick taps on «previous month»', async () => {
    const c = calendar();
    for (const at of [0, 150, 300]) c.tap('next-button', at);
    for (let slide = 0; slide < 3; slide++) await c.land();
    expect(c.shown()).toBe(3);
    c.tap('previous-button', 2000);
    c.tap('previous-button', 2350);
    for (let slide = 0; slide < 2; slide++) await c.land();
    expect([c.shown(), c.asked.length]).toEqual([1, 5]);
  });

  it('takes a held tap back with a quick tap the other way', async () => {
    const c = calendar();
    c.tap('next-button', 0);
    c.tap('previous-button', 150);
    await c.land();
    expect(c.asked).toEqual(['next', 'previous']);
    await c.land();
    expect(c.shown()).toBe(0);

    c.tap('next-button', 2000);
    c.tap('next-button', 2150);
    c.tap('previous-button', 2300);
    await c.land();
    await c.land();
    expect([c.asked.slice(2), c.shown()]).toEqual([['next'], 1]);
  });

  it('stops a held tap before Ionic sees it, and leaves alone the one that starts a slide', () => {
    const c = calendar();
    const first = c.tap('next-button', 0);
    const second = c.tap('next-button', 150);
    expect([first.cancelBubble, second.cancelBubble]).toEqual([false, true]);
  });

  it('waits for the month to turn, not for anything else of the calendar painted again', async () => {
    const c = calendar();
    c.tap('next-button', 0);
    c.tap('next-button', 150);
    await c.repaint();
    expect(c.asked).toEqual(['next']);
    await c.land();
    expect(c.asked).toEqual(['next', 'next']);
  });

  it('lets a tap once the month has turned slide on its own', async () => {
    const c = calendar();
    c.tap('next-button', 0);
    await c.land();
    c.tap('next-button', 600);
    expect(c.asked).toEqual(['next', 'next']);
    await c.land();
    expect(c.shown()).toBe(2);
  });

  it('takes a calendar whose month has not turned a slide after a tap as still: the next tap goes to it', () => {
    const c = calendar();
    c.tap('next-button', 0);
    c.tap('next-button', SLIDE_MS + 1);
    expect(c.asked).toEqual(['next', 'next']);
  });

  it('forgets the tap held by a slide that never turned its month once a later tap starts another', async () => {
    const c = calendar();
    c.tap('next-button', 0);
    c.tap('next-button', 150);
    c.tap('next-button', SLIDE_MS + 200);
    await c.land();
    await c.land();
    expect([c.asked, c.shown()]).toEqual([['next', 'next'], 1]);
  });

  it('leaves alone a tap on anything else of the calendar', () => {
    const c = calendar();
    c.tap('next-button', 0);
    const toggle = c.tap('month-year-button', 100);
    expect([toggle.cancelBubble, c.asked]).toEqual([false, ['next']]);
  });

  it('taps nothing more in a calendar closed while it slides', async () => {
    const c = calendar();
    c.tap('next-button', 0);
    c.tap('next-button', 150);
    c.host.remove();
    await c.land();
    expect(c.asked).toEqual(['next']);
  });
});
