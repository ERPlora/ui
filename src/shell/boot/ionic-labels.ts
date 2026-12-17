// Ionic writes some accessible names as English constants, whatever the person's language: the clear button of a text
// field or a search box is «reset», the arrows of a date picker «Next month», the handle of a sheet «Activate to adjust
// the size of the dialog overlaying the screen». Ionic has no setting for them, and Stencil only rewrites an attribute
// when its own value changes (never: they are constants), so the shell renames them after each render of the components
// that write them, in the language of `<html lang>`, and again when that language changes. A name the screen gave
// (anything but Ionic's English) stays as it is.
import { shellLocale } from '../i18n';
import en from '../locales/en.json';
import es from '../locales/es.json';
import { patchIonicOnDefine } from './ionic-registry-hook';

type LabelKey = keyof typeof en.ionicLabels;

/** Each English name Ionic writes, by its key under `ionicLabels` in the shell's catalogue. */
export const IONIC_LABELS: Record<string, LabelKey> = {
  reset: 'clear',
  'search text': 'search',
  'Select a date': 'date',
  'Select a day': 'day',
  'Select a month': 'month',
  'Select a year': 'year',
  'Select an hour': 'hour',
  'Select a minute': 'minute',
  'Select a day period': 'dayPeriod',
  'Previous month': 'previousMonth',
  'Next month': 'nextMonth',
  'Show more breadcrumbs': 'moreBreadcrumbs',
  'One-time password input': 'oneTimeCode',
  'Activate to adjust the size of the dialog overlaying the screen': 'resizeSheet',
};

/** The Ionic components that write one of them. */
export const LABELLED_CONTROLS = [
  'ion-breadcrumb',
  'ion-datetime',
  'ion-input',
  'ion-input-otp',
  'ion-modal',
  'ion-searchbar',
] as const;

const NAMES = { en: en.ionicLabels, es: es.ionicLabels };

/** Marks a prototype already patched, so a second boot does not rename twice. */
const PATCHED = Symbol.for('erplora.ionic-labels.patched');

/** The components whose names follow a change of language. */
const watched = new Set<string>();

/** Per element, Ionic's name and the one the shell wrote over it last: what it may rename again. */
const wrote = new WeakMap<Element, { ionic: string; name: string }>();

/** Ionic's English name an element still carries, or had before the shell renamed it. */
function ionicNameOf(element: Element): string | undefined {
  const label = element.getAttribute('aria-label') ?? '';
  if (Object.hasOwn(IONIC_LABELS, label)) return label;
  const last = wrote.get(element);
  return last?.name === label ? last.ionic : undefined;
}

/** Writes, in today's language, the names Ionic left in English inside `control` and its shadow root. */
function rename(control: Element): void {
  const names = NAMES[shellLocale(document.documentElement.lang)];
  for (const root of [control, control.shadowRoot]) {
    for (const element of root?.querySelectorAll('[aria-label]') ?? []) {
      const ionic = ionicNameOf(element);
      if (ionic === undefined) continue;
      const name = names[IONIC_LABELS[ionic]];
      wrote.set(element, { ionic, name });
      if (element.getAttribute('aria-label') !== name) element.setAttribute('aria-label', name);
    }
  }
}

function renameSafely(control: Element): void {
  try {
    rename(control);
  } catch (error) {
    // The control still works; a screen reader hears Ionic's English, which is the defect this fixes.
    console.error('[ionic-labels] could not name the controls of', control.tagName, error);
  }
}

type Rendered = HTMLElement & { componentDidRender?: () => void };

/** Stencil calls `componentDidRender` on the element after each render, looked up when it calls it. */
function patchConstructor(ctor: CustomElementConstructor): void {
  const proto = ctor.prototype as Rendered & Record<symbol, unknown>;
  if (!proto || Object.prototype.hasOwnProperty.call(proto, PATCHED)) return;
  Object.defineProperty(proto, PATCHED, { value: true, enumerable: false });
  const original = proto.componentDidRender;
  proto.componentDidRender = function renamedAfterRender(this: Rendered): void {
    original?.call(this);
    renameSafely(this);
  };
}

let following = false;

/** Renames every watched control on screen when the shell changes `<html lang>`. */
function followLanguage(): void {
  if (following || typeof MutationObserver === 'undefined') return;
  following = true;
  new MutationObserver(() => {
    for (const control of document.querySelectorAll([...watched].join(','))) renameSafely(control);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}

/** Names, in the person's language, what Ionic's components write in English for a screen reader. */
export function bootIonicLabels(tags: readonly string[] = LABELLED_CONTROLS): void {
  for (const tag of tags) watched.add(tag);
  for (const tag of patchIonicOnDefine(tags, patchConstructor)) {
    const ctor = globalThis.customElements?.get(tag);
    if (ctor) patchConstructor(ctor);
  }
  followLanguage();
}
