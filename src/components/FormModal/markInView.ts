// «Save» at the end of a long form, pressed with something wrong further up: without this nothing seems to happen.
import { nextTick } from 'vue';

import { writerOf } from './formFields';

/** What a form paints on a field that is wrong or missing, and on a phrase written apart (`data-missing`). */
const MARKED = '.ion-invalid, [data-missing]';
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

/** Once painted, brings into view the first thing `root` marks or, with nothing marked, its red notice. */
export async function bringMarkIntoView(root: Element | null | undefined, said: SaidByTheForm = {}): Promise<void> {
  await nextTick();
  if (!root) return;
  const written = (said.reasons ?? []).flatMap((reason) => writerOf(root, reason) ?? []);
  const mark = firstOf([...root.querySelectorAll(MARKED), ...written]);
  (mark ?? noticeOf(root, said.message))?.scrollIntoView({ block: 'nearest' });
}
