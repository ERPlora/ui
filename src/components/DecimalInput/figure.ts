// The readers of a figure that is not money and can be large (a surface, a stock, an ordered quantity, a count): its
// thousands are read as every amount's are (`parseMoney`), with as many decimals as typed. The field writes a stored
// figure with the page's decimal mark, so only the page's thousands mark is in doubt: «1.250» in Spanish is not
// guessed. A whole number has no decimals to mistake them for, so there «1.000» is a thousand.
import { shellLocale } from '../../shell/i18n';
import { decimalMark, type Money } from '../format';
import { parseMoney } from '../MoneyInput/money';
import { decimalFieldText, readDecimal } from './decimal';
import en from './locales/en.json';
import es from './locales/es.json';

export type FigureRead =
  /** The figure as the server writes it («1250.75»); `null` for an empty field. */
  | { ok: true; value: string | null }
  | { ok: false; reason: 'not_figure' }
  /** `grouped` and `decimal` are what it can be, as the server writes them: «1250» and «1.250». */
  | { ok: false; reason: 'two_ways'; grouped: string; decimal: string };

const TYPED = /^-?[\d.,]+$/;
const WHOLE = /^-?\d+$/;
const ONE_GROUP = { ',': /^-?[1-9]\d{0,2}\.\d{3}$/, '.': /^-?[1-9]\d{0,2},\d{3}$/ };

/** A figure with its thousands grouped («1.250,75» → «1250.75»); `null` when it is none. */
function readGrouped(typed: string): string | null {
  const lastMark = Math.max(typed.lastIndexOf(','), typed.lastIndexOf('.'));
  // ISO 4217's code for no currency.
  const money: Money = { currency: 'XXX', decimals: typed.length - 1 - lastMark };
  const read = parseMoney(typed, { money, signed: true });
  return read.ok && read.cents !== null ? String(read.cents / 10 ** money.decimals) : null;
}

export function readFigure(text: string, locale: string): FigureRead {
  const typed = text.replace(/\s/g, '').replace(/^−/, '-');
  if (!typed) return { ok: true, value: null };
  if (!TYPED.test(typed)) return { ok: false, reason: 'not_figure' };
  if (ONE_GROUP[decimalMark(locale) === ',' ? ',' : '.'].test(typed)) {
    return { ok: false, reason: 'two_ways', grouped: typed.replace(/[.,]/, ''), decimal: typed.replace(',', '.') };
  }
  const value = readDecimal(typed) ?? readGrouped(typed);
  return value === null ? { ok: false, reason: 'not_figure' } : { ok: true, value };
}

const TWO_WAYS = { en: en.decimalInput.twoWays, es: es.decimalInput.twoWays };

/** What is said under a figure that reads two ways, in `locale`: both readings as a field writes them back; `''` for a
 *  figure that reads one way or for what is no figure. A field that is no `DecimalInput` (a value that can also be a
 *  text) says it with the same words. */
export function twoWaysText(text: string, locale: string): string {
  const read = readFigure(text, locale);
  if (read.ok || read.reason !== 'two_ways') return '';
  const [grouped, decimal] = [read.grouped, read.decimal].map((reading) => decimalFieldText(reading, locale));
  return TWO_WAYS[shellLocale(locale)].replace('{typed}', text.trim()).replace('{grouped}', grouped).replace('{decimal}', decimal);
}

/** The language of the page, which the shell keeps in step with the person's. */
export const pageLocale = (): string =>
  (typeof document === 'undefined' ? '' : document.documentElement.lang) || (typeof navigator === 'undefined' ? '' : navigator.language) || 'en';

/** What a whole-number field sends: its number, with its thousands as the page's language writes them («1.000» in
 *  Spanish, «1,000» in English); `null` for an empty field; a figure with decimals or what is no figure as typed
 *  («1,5»), so the server refuses it under its field, never another number. */
export function serverWhole(text: string, locale: string = pageLocale()): number | string | null {
  const typed = text.trim();
  if (!typed) return null;
  const read = readFigure(typed, locale);
  const figure = read.ok ? read.value : read.reason === 'two_ways' ? read.grouped : null;
  return figure !== null && WHOLE.test(figure) ? Number(figure) : typed;
}
