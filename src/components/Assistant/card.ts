// The card of a write as the server describes it (the turn's `confirm` frame, built by the Hub's base/assistant.py
// `card`): its action by its verb (`AssistantConfig.verbKey`) and its app by its name, never the operation's id, and
// each datum in words.
import { formatMoney, type Money } from '../format/money';
import { formatQuantity } from '../format/quantity';

export interface AssistantField {
  name: string;
  label: string;
  kind: 'text' | 'money' | 'bool' | 'list' | 'object' | 'empty';
  value: unknown;
  /** Its `label` is the title its app wrote («Cuenta» for the check a write of Tables touches): the card calls it so,
   *  over its own word for a datum it knows by its name (`FIELDS`). */
  titled?: boolean;
  /** An amount its app declares signed (Cash register's difference): «+» over, «-» short, none at zero. */
  signed?: boolean;
  /** The currency of an amount of a preview, as its read answers it (an invoice keeps the one it was issued in);
   *  none = the business's, the card's own. */
  money?: Money | null;
  /** A list whose every item the server said in words (a record by its name, a moment, a value by its label, an
   *  amount, a line by what it carries: `live.assistant.NAMED`): the card says its items. Without it, how many it
   *  carries (codes nobody names). */
  named?: boolean;
  /** A value of a closed list («Claro», «50 m»): it says which option was chosen, never which datum it is. */
  choice?: boolean;
  /** A colour as `#rrggbb` its schema declares: its code goes beside its swatch, as the form that asks for it paints it. */
  colour?: boolean;
}

export interface AssistantCard {
  operation: string;
  app: string;
  app_name: string;
  action: string;
  risk: 'normal' | 'high';
  fields: AssistantField[];
  count: number | null;
  confirm_word: string;
  blocked: boolean;
  /** The business's currency for its amounts. */
  money?: Money | null;
  /** What a dangerous write will do, as the read its app declares answers it for this person; none when
   *  its app declares no preview. */
  preview?: AssistantField[] | null;
  /** A write of settings (an app's, or the person's own): it touches no record, so none of its data is what it is
   *  about, and each goes by its name, the first too. */
  settings?: boolean;
}

type Translate = (key: string, values?: Record<string, unknown>) => string;

export interface CardFormat {
  locale: string;
  money?: Money;
  t: Translate;
}

/** The data a card names itself in the person's language (`assistant.card.fields.<name>`, the chat's own words) unless their app titles
 *  them; another, by the label the server gives it in that language (base/assistant.py `_label`). */
const FIELDS = [
  'name', 'price', 'amount', 'note', 'notes', 'status', 'email', 'phone', 'quantity', 'qty', 'description',
  'duration_minutes', 'date', 'time', 'starts_at', 'ends_at', 'customer_id', 'reason', 'id', 'ids', 'title', 'category',
  'app',
];

export function fieldLabelKey(name: string): string | null {
  return FIELDS.includes(name) ? `assistant.card.fields.${name}` : null;
}

/** A key that is a figure (the face value of what a cash count counted) is data the person reads; any other is a name
 *  of the code's, in English. */
const FIGURE = /^\d+(?:[.,]\d+)?$/;

/** An amount inside an object or a list, as the server sends it (base/assistant.py `_Words.amount`): written as one on
 *  top of the card, in its currency (`money`; none, the card's) and with the screen's own symbol. */
interface AssistantAmount {
  kind: 'money';
  value: number;
  money?: Money | null;
}

const AMOUNT_KEYS = new Set(['kind', 'value', 'money']);

function isAmount(value: unknown): value is AssistantAmount {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const shape = value as Record<string, unknown>;
  return shape.kind === 'money' && typeof shape.value === 'number' && Object.keys(shape).every((key) => AMOUNT_KEYS.has(key));
}

/** An object datum in words: by its values, as a
 *  summary says an address or a ticket a variant, never by its keys — but a figure's —; its empty data left out, a
 *  yes or no in words, an amount as one on top (`isAmount`), a list's items one after another. Empty: '' (the caller
 *  writes the dash). */
function compact(value: unknown, format: CardFormat): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return format.t(value ? 'assistant.card.yes' : 'assistant.card.no');
  if (typeof value !== 'object') return String(value);
  if (isAmount(value)) return fieldText({ name: '', label: '', kind: 'money', value: value.value, money: value.money }, format);
  const parts = Array.isArray(value)
    ? value.map((item) => compact(item, format))
    : Object.entries(value as Record<string, unknown>).map(([key, inner]) => {
        const text = compact(inner, format);
        return text && FIGURE.test(key) ? `${key}: ${text}` : text;
      });
  return parts.filter(Boolean).join(Array.isArray(value) ? ', ' : ' · ');
}

/** The items a list says by name: up to this many, every one; past it, one fewer and how many more (Odoo's tags list,
 *  «A, B, C y 2 más»: never «and 1 more» for an item that could have been named). */
const LIST_NAMES = 4;

/** A figure of a line as the server sends it (`live.assistant._FIGURE`): a number, or the text of a decimal («2.500»). */
const DECIMAL = /^-?\d+(?:\.\d+)?$/;

function isFigure(value: unknown): boolean {
  return (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'string' && DECIMAL.test(value));
}

function isEmpty(datum: unknown): boolean {
  return datum === null || datum === '' || (Array.isArray(datum) && datum.length === 0);
}

/** A line in words: its texts first (a record's name, a name or words the person said, a moment), then its figures, a
 *  quantity as the screens write one and an amount as money («Vino tinto · 6», «Preferencia de mesa · Terraza»,
 *  «12:00 · 23:30»). None for a line without a text (a bare figure: its record left out) or with a yes or no, an object
 *  or a list, which say nothing without their names. Its empty data do not count. */
function lineText(item: unknown, format: CardFormat): string | null {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return null;
  const data = Object.values(item).filter((datum) => !isEmpty(datum));
  const names = data.filter((datum): datum is string => typeof datum === 'string' && !DECIMAL.test(datum));
  const figures = data.filter((datum) => isFigure(datum) || isAmount(datum));
  if (names.length === 0 || names.length + figures.length !== data.length) return null;
  const said = figures.map((figure) => (isAmount(figure) ? compact(figure, format) : formatQuantity(figure, format.locale)));
  return [...names, ...said].join(' · ');
}

/** An item of a list said as a value on top — a text (a record the server names), a figure, a yes or no, an amount, a
 *  line in words (`lineText`) —; '' when it cannot be: a record the server left out, or a line `lineText` cannot say. */
function listItem(item: unknown, format: CardFormat): string {
  const value = typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean' || isAmount(item);
  return value ? compact(item, format) : (lineText(item, format) ?? '');
}

/** How a sentence ends, with the quote or bracket that closes it. */
const SENTENCE_END = /[.!?…]["»”)]*$/;

/** What goes between the items of a list: a comma; a semicolon when one carries a comma itself (a moment in Spanish,
 *  «2 nov 2026, 10:00»), as the RAE and English style guides separate a series whose items have commas; a line break
 *  when one ends as a sentence, since a space would run together names that end in an abbreviation («Agua 33 cl.»). */
function separatorOf(items: readonly string[]): string {
  if (items.some((item) => SENTENCE_END.test(item))) return '\n';
  return items.some((item) => item.includes(',')) ? '; ' : ', ';
}

/** A list in words, when the server said its items in words
 *  (`named`): one after another (`separatorOf`), the ones it cannot say among the more; else, or none it can say, how
 *  many it carries. */
function listText(items: readonly unknown[], named: boolean, format: CardFormat): string {
  const said = named ? items.map((item) => listItem(item, format)).filter(Boolean) : [];
  if (said.length === 0) return format.t('assistant.card.items', { count: items.length });
  const shown = said.slice(0, items.length <= LIST_NAMES ? LIST_NAMES : LIST_NAMES - 1);
  const more = items.length - shown.length;
  const separator = separatorOf(shown);
  const text = shown.join(separator);
  if (more === 0) return text;
  return format.t('assistant.card.more', { items: separator === '\n' ? `${text}\n` : text, count: more });
}

export function fieldText(field: AssistantField, format: CardFormat): string {
  switch (field.kind) {
    case 'empty':
      return '—';
    case 'money': {
      const text = formatMoney(field.value, format.locale, field.money ?? format.money);
      return field.signed && Number(field.value) > 0 && text !== '—' ? `+${text}` : text;
    }
    case 'bool':
      return format.t(field.value ? 'assistant.card.yes' : 'assistant.card.no');
    case 'list':
      return listText(Array.isArray(field.value) ? field.value : [], field.named === true, format);
    case 'object':
      return compact(field.value, format) || '—';
    default:
      return String(field.value);
  }
}

/** A datum by its name and its value in words: the title its app wrote, else its name in the person's language, else
 *  the server's label. */
function namedText(field: AssistantField, format: CardFormat): string {
  const key = field.titled ? null : fieldLabelKey(field.name);
  return `${key ? format.t(key) : field.label}: ${fieldText(field, format)}`;
}

/** A dangerous write's data, one line each, by their names (`namedText`). What it sends and what it will do (its
 *  preview) are said alike. */
export function fieldLines(fields: readonly AssistantField[], format: CardFormat): string[] {
  return fields.map((field) => namedText(field, format));
}

/** A part of a person's name: alone it does not say which one it is, nor that the other stays. */
const NAME_PARTS = new Set(['first_name', 'last_name']);

/** Whether a datum says what it is by its value alone: a name, a record or a moment in words, or records by their
 *  names. A figure, an amount, a yes or no, a value of a closed list or a part of a person's name says nothing of what
 *  it is, and an object's values would run into the line's own. */
function readsAlone(field: AssistantField): boolean {
  if (field.kind === 'text') return field.choice !== true && field.colour !== true && !NAME_PARTS.has(field.name) && !isFigure(field.value);
  return field.kind === 'list' && field.named === true;
}

/** The billing details of who pays: a change clears the ones it sends empty. */
const PAYER_DETAILS = new Set([
  'billing_name', 'tax_id', 'billing_address', 'billing_city', 'billing_postal_code', 'billing_country', 'billing_email',
]);

/** Whether a datum shows on a normal write's line: an empty one does not, but a part of a person's name or, on a change,
 *  a detail of a payer sent as an empty text, which the write clears. */
function showsOnLine(field: AssistantField, action: string): boolean {
  if (field.kind !== 'empty') return true;
  return field.value === '' && (NAME_PARTS.has(field.name) || (action === 'update' && PAYER_DETAILS.has(field.name)));
}

/** A datum of a normal write's line in words, and the colour whose swatch goes beside them (a datum marked `colour`). */
export interface CardPart {
  text: string;
  colour?: string;
}

/** A normal write's line datum by datum: every datum it sends that shows (`showsOnLine`). The first, what the write is
 *  about (its record or its name), by its value when it reads alone; every other by its name too, as the dangerous
 *  lines say them: the minimum price is not the price, nor the new time the old one. A write of settings is about no
 *  record: its first datum goes by its name as well. */
export function cardParts(card: AssistantCard, format: CardFormat): CardPart[] {
  return card.fields
    .filter((field) => showsOnLine(field, card.action))
    .map((field, index) => {
      const alone = index === 0 && card.settings !== true && readsAlone(field);
      const text = alone ? fieldText(field, format) : namedText(field, format);
      return field.colour === true && typeof field.value === 'string' ? { text, colour: field.value } : { text };
    });
}

/** A normal write in one line (`cardParts`), its data one after another. */
export function cardLine(card: AssistantCard, format: CardFormat): string {
  return cardParts(card, format)
    .map((part) => part.text)
    .join(' · ');
}

/** Whether `typed` is what the card asks, as `ConfirmDialog` (which asks it) and the server compare it: spaces around
 *  and case ignored, accents not; a normal write asks nothing; a blocked one, never. */
export function typedMatches(card: AssistantCard, typed: string): boolean {
  if (card.blocked) return false;
  return card.confirm_word === '' || typed.trim().toLocaleLowerCase() === card.confirm_word.toLocaleLowerCase();
}
