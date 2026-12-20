// `useRefusal` heard from the form itself: which refused field the person corrected, told by what the form says.
// Typing sends a native `input` up the form (Ionic's scoped fields too, a Combo's choice, a group's `useGroupChange`);
// a select, a toggle or a checkbox only says `ionChange`. FormModal uses it on its own form, and so does a form that is
// no FormModal (a page's, a quick add inside a search) on its `<form>`. The ends of a range (a minimum and its maximum,
// a start and its end) are told by the form: the server says what is wrong with the range under one end, and changing
// the other end can correct it too.
import { toValue, watch, type MaybeRefOrGetter } from 'vue';

import { CONTROLS, FIELD_HOSTS, nameOf, shownMessageOf, writerOf } from './formFields';
import { isAbout, useRefusal, type Refusal, type UseRefusalOptions } from './refusal';
import type { FormModalError } from './types';

type Reasons = Readonly<Record<string, string>>;
type Ranges = readonly (readonly string[])[];

export interface FormRefusalOptions extends UseRefusalOptions {
  /** The names of the ends of each range the server judges (`[['min_choices', 'max_choices']]`). */
  ranges?: MaybeRefOrGetter<Ranges | undefined>;
}

/** The controls whose `name` says which refused field a change is about; a group says it by `useGroupChange`. */
const NAMED = `${CONTROLS}, fieldset, output`;

/** A text field says on blur, by `ionChange`, what its `input` already told: after Enter sent the form, leaving the
 *  field corrects nothing. */
const TEXT_FIELDS = 'ion-input, ion-textarea, ion-searchbar';

/** Where a change says which field it is: the keystroke lands on Ionic's native input, inside its field; a Combo says
 *  its choice from its wrapper, around one. */
function candidatesOf(target: Element): Element[] {
  const inside = target.querySelectorAll(FIELD_HOSTS);
  return [target.closest(FIELD_HOSTS), target, inside.length === 1 ? inside[0] : null].filter((el): el is Element => !!el);
}

/** The names the controls of the form carry. */
const namesIn = (root: Element): Set<string | null> => new Set([...root.querySelectorAll(NAMED)].map(nameOf));

/** The refused fields the changed control is: by its own `name`, with the items of the list typed in it that have no
 *  control of their own; else by the reason it shows, when no other refused field has those words (two fields saying
 *  «Required.» are not told apart by guess). The keystroke lands on Ionic's native input, inside its field; a Combo says
 *  its choice from its wrapper, around one. `null`: it shows a reason it cannot tell apart; nothing: it tells nothing. */
function fieldsOf(target: Element, root: Element, reasons: Reasons): string[] | null | undefined {
  const pending = Object.keys(reasons);
  if (pending.length === 0) return null;
  for (const el of candidatesOf(target)) {
    const name = nameOf(el);
    const named = name ? pending.filter((key) => key === name || (isAbout(key, name) && !namesIn(root).has(key))) : [];
    if (named.length > 0) return named;
    const shown = shownMessageOf(el);
    if (shown) {
      const saying = pending.filter((key) => reasons[key] === shown);
      return saying.length === 1 ? saying : null;
    }
  }
  return undefined;
}

/** The box a reason written apart from any field speaks of: the nearest one around it that holds a control (the lines
 *  of a day's opening hours, with the reason under them). */
function groupOf(writer: Element, root: Element): Element | null {
  for (let el = writer.parentElement; el; el = el.parentElement) {
    if (el.querySelector(CONTROLS)) return el;
    if (el === root) return null;
  }
  return null;
}

const depthOf = (el: Element): number => {
  let depth = 0;
  for (let up = el.parentElement; up; up = up.parentElement) depth++;
  return depth;
};

/** The refused fields whose reason the form writes apart, around the changed control, and that no control of the form
 *  names (that name says when it changes): those of the innermost box around it. A reason two refused fields share
 *  is not told apart by guess. */
function groupsAround(target: Element, root: Element, reasons: Reasons): string[] {
  const pending = Object.keys(reasons);
  const named = namesIn(root);
  const around = pending.flatMap((key) => {
    const reason = reasons[key];
    if (named.has(key) || pending.some((other) => other !== key && reasons[other] === reason)) return [];
    const writer = writerOf(root, reason);
    const group = writer && groupOf(writer, root);
    return group?.contains(target) ? [{ key, depth: depthOf(group) }] : [];
  });
  const deepest = Math.max(...around.map(({ depth }) => depth));
  return around.filter(({ depth }) => depth === deepest).map(({ key }) => key);
}

/** The other ends of the range the changed control is an end of, when the refusal names nothing of this end: what they
 *  say is then about the range (a maximum below the minimum), which this change may have corrected. */
function otherEnds(target: Element, ranges: Ranges, refused: Reasons): string[] {
  const name = candidatesOf(target).map(nameOf).find((found) => found !== null);
  const range = name ? ranges.find((ends) => ends.includes(name)) : undefined;
  if (!name || !range || Object.keys(refused).some((key) => isAbout(key, name))) return [];
  return range.filter((end) => end !== name);
}

export function useFormRefusal(
  root: MaybeRefOrGetter<Element | null | undefined>,
  error: MaybeRefOrGetter<FormModalError | null | undefined>,
  options: FormRefusalOptions = {},
): Refusal {
  const refusal = useRefusal(error, options);

  /** What a change corrected; a search in a field's own popover or modal is no change of the form. */
  function onEdit(event: Event): void {
    const form = toValue(root);
    const target = event.target;
    if (!form || !(target instanceof Element)) return;
    const overlay = target.closest('ion-popover, ion-modal');
    if (overlay && form.contains(overlay)) return;
    const reasons = refusal.fieldErrors.value;
    const fields = fieldsOf(target, form, reasons);
    const corrected = fields === undefined ? groupsAround(target, form, reasons) : (fields ?? []);
    if (corrected.length === 0) refusal.changed();
    for (const name of corrected) refusal.changed(name);
    for (const end of otherEnds(target, toValue(options.ranges) ?? [], refusal.refusedFields.value)) refusal.changed(end);
  }

  function onIonChange(event: Event): void {
    if (event.target instanceof Element && event.target.matches(TEXT_FIELDS)) return;
    onEdit(event);
  }

  watch(
    () => toValue(root),
    (form, _, onCleanup) => {
      if (!form) return;
      form.addEventListener('input', onEdit);
      form.addEventListener('ionChange', onIonChange);
      onCleanup(() => {
        form.removeEventListener('input', onEdit);
        form.removeEventListener('ionChange', onIonChange);
      });
    },
    { immediate: true, flush: 'sync' },
  );

  return refusal;
}
