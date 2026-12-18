// Ionic's calendar (ion-datetime) answers a tap on its «next month» or «previous month» arrow by sliding to the month
// beside the one shown, and only turns its month once the slide is over. A tap while it still slides asks for that same
// month again, so two quick taps on an arrow moved one month. Here such a tap is held instead, and once the month has
// turned the calendar takes it, one slide after another: two taps, two months, as any calendar does. Its parts are
// Ionic's public ones (`next-button`, `previous-button`, `month-year-button`).

const NEXT = '[part~="next-button"]';
const PREVIOUS = '[part~="previous-button"]';
const MONTH = '[part~="month-year-button"]';

/** Longer than any slide: a calendar whose month has not turned this long after a tap is not sliding. */
export const SLIDE_MS = 1000;

interface Slide {
  /** The month the calendar slides from, as its header reads it. */
  from: string;
  /** When the tap that started it touched. */
  at: number;
  /** The taps held meanwhile: one up for each on «next month», one down for each on «previous month». */
  held: number;
  watch: MutationObserver;
}

const slides = new WeakMap<HTMLElement, Slide>();

const monthOf = (calendar: HTMLElement): string => calendar.shadowRoot?.querySelector(MONTH)?.textContent ?? '';

/** +1 for a tap on «next month», -1 on «previous month», 0 on anything else. */
function stepOf(event: Event): number {
  for (const node of event.composedPath()) {
    if (!(node instanceof Element)) continue;
    if (node.matches(NEXT)) return 1;
    if (node.matches(PREVIOUS)) return -1;
  }
  return 0;
}

function startSlide(calendar: HTMLElement, root: ShadowRoot, at: number): void {
  const slide: Slide = { from: monthOf(calendar), at, held: 0, watch: new MutationObserver(() => turned(calendar, slide)) };
  slide.watch.observe(root, { subtree: true, childList: true, characterData: true });
  slides.set(calendar, slide);
}

/** Once the month has turned, the calendar takes the next held tap, which carries the rest. */
function turned(calendar: HTMLElement, slide: Slide): void {
  if (monthOf(calendar) === slide.from) return;
  slide.watch.disconnect();
  slides.delete(calendar);
  if (slide.held === 0 || !calendar.isConnected) return;
  const step = Math.sign(slide.held);
  calendar.shadowRoot?.querySelector<HTMLElement>(step > 0 ? NEXT : PREVIOUS)?.click();
  const next = slides.get(calendar);
  if (next) next.held += slide.held - step;
}

/** For the capture phase of a click on an ion-datetime: holds a tap on an arrow while the calendar slides, before Ionic
 *  sees it, and lets through the one that starts a slide. */
export function countEveryMonthTap(event: MouseEvent): void {
  const calendar = event.currentTarget as HTMLElement;
  const root = calendar.shadowRoot;
  const step = stepOf(event);
  if (!root || step === 0) return;
  const slide = slides.get(calendar);
  if (slide && event.timeStamp - slide.at < SLIDE_MS) {
    event.stopPropagation();
    slide.held += step;
    return;
  }
  slide?.watch.disconnect();
  startSlide(calendar, root, event.timeStamp);
}
