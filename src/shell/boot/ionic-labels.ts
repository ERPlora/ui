// Ionic writes some accessible names as English constants, whatever the person's language: the clear button of a text
// field or a search box is «reset», the arrows of a date picker «Next month», its year toggle «Show year picker», the eye
// of a password «Show password», the handle of a sheet «Activate to adjust the size of the dialog overlaying the screen».
// Ionic has no setting for them, and Stencil only rewrites an attribute when its own value changes, so the shell renames
// them after each render of the components that write them, in the language of `<html lang>`, and again when that
// language changes. A button Ionic draws as `ion-button` keeps its name on the native button inside its own shadow
// root, so the shell looks there too. A name the screen gave (not one of these) stays as it is.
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
  'Show year picker': 'showYearPicker',
  'Hide year picker': 'hideYearPicker',
  'Show password': 'showPassword',
  'Hide password': 'hidePassword',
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
  'ion-input-password-toggle',
  'ion-modal',
  'ion-searchbar',
] as const;

const NAMES = { en: en.ionicLabels, es: es.ionicLabels };

/** Marks a prototype already patched, so a second boot does not rename twice. */
const PATCHED = Symbol.for('erplora.ionic-labels.patched');

/** The components whose names follow a change of language. */
const watched = new Set<string>();

/** Each English name Ionic writes and each name of ours for it, in every language, to Ionic's: what the shell renames,
 *  also after the language changes and after an `ion-button` carried the name to the button inside. */
const IONIC_NAME_OF = new Map<string, string>(
  Object.entries(IONIC_LABELS).flatMap(([ionic, key]) => [
    [ionic, ionic],
    ...Object.values(NAMES).map((names): [string, string] => [names[key], ionic]),
  ]),
);

/** Where `control` draws: its shadow root (or, for a scoped one, itself) and the shadow roots of the components drawn
 *  there, as each `ion-button`'s. What is slotted into a shadow component is the screen's, not Ionic's. */
function rootsOf(control: Element): (Element | ShadowRoot)[] {
  const roots: (Element | ShadowRoot)[] = [control.shadowRoot ?? control];
  for (const root of roots) {
    for (const element of root.querySelectorAll('*')) if (element.shadowRoot) roots.push(element.shadowRoot);
  }
  return roots;
}

/** Writes, in today's language, the names Ionic left in English where `control` draws. */
function rename(control: Element): void {
  const names = NAMES[shellLocale(document.documentElement.lang)];
  for (const root of rootsOf(control)) {
    for (const element of root.querySelectorAll('[aria-label]')) {
      const ionic = IONIC_NAME_OF.get(element.getAttribute('aria-label') ?? '');
      if (ionic === undefined) continue;
      const name = names[IONIC_LABELS[ionic]];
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
