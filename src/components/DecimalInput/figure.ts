// The reader of a figure that is not money and can be large (a surface, a stock, an ordered quantity): its thousands
// are read as every amount's are (`parseMoney`), with as many decimals as typed. The field writes a stored figure with
// the page's decimal mark, so only the page's thousands mark is in doubt: «1.250» in Spanish is not guessed.
import { decimalMark, type Money } from '../format';
import { parseMoney } from '../MoneyInput/money';
import { readDecimal } from './decimal';

export type FigureRead =
  /** The figure as the server writes it («1250.75»); `null` for an empty field. */
  | { ok: true; value: string | null }
  | { ok: false; reason: 'not_figure' }
  /** `grouped` and `decimal` are what it can be, as the server writes them: «1250» and «1.250». */
  | { ok: false; reason: 'two_ways'; grouped: string; decimal: string };

const TYPED = /^-?[\d.,]+$/;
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
