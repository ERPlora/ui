// «Save» at the end of a long form, pressed with something wrong further up: without this nothing seems to happen.
import { nextTick } from 'vue';

import { writerOf } from './formFields';

/** What a form paints on a field that is wrong or missing. */
const MARKED = '.ion-invalid';
const NOTICE = '.inline-feedback[data-tone="danger"]';

export interface SaidByTheForm {
  /** The reasons of the fields, for the ones the page writes by itself, apart from any field. */
  reasons?: readonly string[];
  /** The refusal's own message: with nothing marked, its notice is what comes into view. */
  message?: string;
}

const firstOf = (elements: readonly Element[]): Element | undefined =>
  elements.reduce<Element | undefined>(
    (first, el) => (first && !(el.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) ? first : el),
    undefined,
  );

function noticeOf(root: Element, message: string | undefined): Element | null {
  const writer = message ? writerOf(root, message) : null;
  return root.querySelector('.ep-settings-form-footer__error') ?? writer?.closest(NOTICE) ?? writer ?? root.querySelector(NOTICE);
}

const heightOf = (el: Element): number => el.getBoundingClientRect().height;

/** Brings `el` into view, moving no more than it needs. Ionic paints a field's reason under it in the next frame: a field
 *  that grows then comes into view again, since at the end of a window there was no room to scroll to before. */
export async function comeIntoView(el: Element): Promise<void> {
  el.scrollIntoView({ block: 'nearest' });
  const height = heightOf(el);
  await new Promise(requestAnimationFrame);
  if (heightOf(el) !== height) el.scrollIntoView({ block: 'nearest' });
}

/** Where `root` says `reason` itself: the whole notice it is written in, or else the element holding its text. */
function sayerOf(root: Element, reason: string): Element | null {
  const writer = reason ? writerOf(root, reason) : null;
  const notice = writer?.closest('.inline-feedback');
  return notice && root.contains(notice) ? notice : writer;
}

/** The first thing `root` marks: a field (`marked`), a phrase marked `data-missing`, or where the page wrote one of
 *  `reasons` itself. */
export function firstMarkIn(root: Element, reasons: readonly string[] = [], marked = MARKED): Element | undefined {
  const written = reasons.flatMap((reason) => sayerOf(root, reason) ?? []);
  return firstOf([...root.querySelectorAll(marked), ...root.querySelectorAll('[data-missing]'), ...written]);
}

/** Once painted, brings into view the first thing `root` marks or, with nothing marked, its red notice. */
export async function bringMarkIntoView(root: Element | null | undefined, said: SaidByTheForm = {}): Promise<void> {
  await nextTick();
  if (!root) return;
  const target = firstMarkIn(root, said.reasons) ?? noticeOf(root, said.message);
  if (target) await comeIntoView(target);
}
