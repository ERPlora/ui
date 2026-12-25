// The readers of `DecimalInput`, the field a figure that is not money is typed in (a percent, a quantity, a count): a
// comma or a point is its decimal mark, whatever the device's language, and it is sent as the server writes a decimal
// («5,2» → «5.2»). It is written ungrouped, so a single mark is always the decimal one (a figure
// that can be large is read with `readFigure` instead). What is no figure, or a figure
// with decimals in a whole-number field, is sent as typed: the server knows the field's limits and decimals, and says
// why under the field. A stored decimal goes back into the field with `decimalFieldText`.
import { decimalMark } from '../format';

const FIGURE = /^-?\d+(?:[.,]\d+)?$/;
const WHOLE = /^-?\d+$/;

/** The figure a field holds, as the server writes it («5,2» → «5.2»); `null` when it holds none. */
export function readDecimal(text: string): string | null {
  const typed = text.trim();
  return FIGURE.test(typed) ? typed.replace(',', '.') : null;
}

/** What a decimal field sends: its figure as the server reads it; `null` for an empty field; what is no figure, as
 *  typed. */
export function serverDecimal(text: string): string | null {
  return readDecimal(text) ?? (text.trim() || null);
}

/** What a whole-number field sends: its number; `null` for an empty field; anything else as typed («1,5»), never another
 *  number. */
export function serverWhole(text: string): number | string | null {
  const typed = text.trim();
  if (!typed) return null;
  return WHOLE.test(typed) ? Number(typed) : typed;
}

/** A stored decimal («5.20», or a number) as its field shows it: the page's decimal mark, ungrouped, without the zeros
 *  it does not need («5,2»); `''` for none; what is no figure, as it came. */
export function decimalFieldText(value: string | number | null | undefined, locale: string): string {
  if (value === null || value === undefined || value === '') return '';
  const number = Number(value);
  // Above that, a number would change its last digits.
  if (!Number.isFinite(number) || Math.abs(number) > Number.MAX_SAFE_INTEGER) return String(value);
  return String(number).replace('.', decimalMark(locale));
}
