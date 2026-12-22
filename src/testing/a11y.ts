// What axe's `role-img-alt` and `button-name` rules check, on a DOM happy-dom can build: it lays nothing out and
// runs no Ionic, so the rules are read on the elements and attributes we render. Ionic paints every `ion-icon` as
// `role="img"`, so an icon is either decorative (`aria-hidden="true"`, next to a text or inside a named button) or
// named (`HubIcon`'s `label`). Shared by this package and the apps that use it.

const HIDDEN = '[aria-hidden="true"], [inert]';
const BUTTONS = 'button, ion-button, ion-segment-button, ion-menu-button, ion-back-button, [role="button"]';

const hidden = (el: Element): boolean => el.closest(HIDDEN) !== null;

const named = (el: Element): boolean =>
  !!el.getAttribute('aria-label')?.trim() || !!el.getAttribute('aria-labelledby')?.trim();

/** Named on the host, or on the native button where hydrated Ionic moves the host's `aria-label`. */
const ownName = (el: Element): boolean => {
  const native = el.shadowRoot?.querySelector('button, a');
  return named(el) || (!!native && named(native));
};

function readableText(el: Element): string {
  let text = '';
  for (const node of el.childNodes) {
    if (node.nodeType === 3) text += node.textContent ?? '';
    else if (node.nodeType === 1 && !(node as Element).matches(HIDDEN)) text += readableText(node as Element);
  }
  return text.trim();
}

/** Every `ion-icon` under `root` that assistive tech reaches (not hidden) without a name. */
export function unnamedIcons(root: ParentNode): Element[] {
  return [...root.querySelectorAll('ion-icon')].filter((icon) => !hidden(icon) && !ownName(icon));
}

/** Every button under `root` that assistive tech reaches without a name: no `aria-label`,
 *  `aria-labelledby` or `title`, and no readable text (an icon alone names nothing). */
export function unnamedButtons(root: ParentNode): Element[] {
  return [...root.querySelectorAll(BUTTONS)].filter(
    (button) => !hidden(button) && !ownName(button) && !button.getAttribute('title')?.trim() && !readableText(button),
  );
}

/** One attribute of a tag with its whole value: a `>` inside `@click="() => a > b"` does not end it. */
export const ATTR = String.raw`\s+[^\s=>/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?`;
const ION_ICON_TAG = new RegExp(String.raw`<(?:ion-icon|IonIcon)\b(?:${ATTR})*\s*/?>`, 'g');
/** Hidden or named, written or bound (`:aria-hidden`), or spread by `v-bind="…"` (HubIcon). */
const A11Y_ATTR = /\s(?::|v-bind:)?(?:aria-hidden|aria-label|aria-labelledby)\b|\sv-bind\s*=/;

/** The `<ion-icon …>` tags of a template source with neither `aria-hidden` nor a name. */
export function bareIonIcons(source: string): string[] {
  return [...source.matchAll(ION_ICON_TAG)].map(([tag]) => tag).filter((tag) => !A11Y_ATTR.test(tag));
}

/** What a person presses, as a template writes it: `ion-button` or `IonButton`. */
const PRESSED = ['button', 'a', 'router-link', 'ion-button', 'ion-segment-button', 'ion-fab-button', 'ion-tab-button'];
/** Painted by Ionic as an icon, without anything inside. */
const PAINTED_BY_IONIC = ['ion-menu-button', 'ion-back-button'];
const LINKS = /^(?:a|router-link)$/;
const ICON = /<(?:HubIcon|hub-icon|ion-icon|IonIcon|svg)(?=[\s/>])/;
const ICON_ONLY_SLOT = /\sslot="icon-only"/;
/** Written, bound or kept up to date through `v-native-aria`. */
const NAME = /\s(?::|v-bind:)?aria-label(?:ledby)?="[^"]|\sv-native-aria="[^"]*'aria-label(?:ledby)?'/;
const TITLE = /\s(?::|v-bind:)?title="[^"]/;
const BACK_TEXT = /\s(?::|v-bind:)?text="[^"]/;
const PAINTS_ITSELF = /\sv-(?:text|html)="/;
/** `v-bind="…"` may carry the name and the title: what it hands over is not in the template. */
const SPREAD = /\sv-bind="/;
const ANY_TAG = new RegExp(String.raw`</?[\w-]+(?:${ATTR})*\s*/?>`, 'g');
/** A text only for the eye (a glyph such as «×»): nobody reads it. */
const HIDDEN_TEXT = new RegExp(String.raw`<([\w-]+)(?:${ATTR})*?\s+aria-hidden="true"(?:${ATTR})*\s*>[^<]*</\1\s*>`, 'g');

const pascal = (tag: string): string => tag.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase());
const spellings = (tag: string): string => (tag.includes('-') ? `${tag}|${pascal(tag)}` : tag);

interface Pressed {
  tag: string;
  /** Where it starts in the source. */
  at: number;
  opening: string;
  content: string;
}

/** Every `tag` of a template source: what it opens with and what it holds. */
function pressed(source: string, tag: string): Pressed[] {
  const names = spellings(tag);
  const element = new RegExp(String.raw`(<(?:${names})(?=[\s/>])(?:${ATTR})*\s*)(?:/>|>([\s\S]*?)</(?:${names})\s*>)`, 'g');
  return [...source.matchAll(element)].map((match) => {
    const [whole, start, content] = match;
    return { tag, at: match.index, opening: content === undefined ? whole : `${start}>`, content: content ?? '' };
  });
}

/** What a button paints as text: its words, its interpolations and what a slot brings. */
const paintedText = (content: string): string =>
  content.replace(HIDDEN_TEXT, '').replace(/<slot[\s/>]/g, 'slot$&').replace(ANY_TAG, '').trim();

function iconOnly({ tag, opening, content }: Pressed): boolean {
  if (ICON_ONLY_SLOT.test(content)) return true;
  if (PAINTS_ITSELF.test(opening) || paintedText(content) !== '') return false;
  if (tag === 'ion-back-button') return !BACK_TEXT.test(opening);
  return !LINKS.test(tag) || ICON.test(content);
}

function titled({ opening, content }: Pressed): boolean {
  return SPREAD.test(opening) || (TITLE.test(opening) && (NAME.test(opening) || paintedText(content) !== ''));
}

/** The opening tags, in a template source, of the buttons that are only their icon (or an icon beside a datum, in the
 *  `icon-only` slot) and lack their accessible name or their title. A link counts when all it holds is an icon. */
export function untitledIconButtons(source: string): string[] {
  const template = source.replace(/<!--[\s\S]*?-->/g, '');
  return [...PRESSED, ...PAINTED_BY_IONIC]
    .flatMap((tag) => pressed(template, tag))
    .filter((button) => iconOnly(button) && !titled(button))
    .sort((one, other) => one.at - other.at)
    .map(({ opening }) => opening);
}
