export interface TextPart {
  text: string;
  /** A number or code joined by a hyphen («20261231-0005», «F2026-000001»), or an amount with its sign («-€2.53»): one
   *  datum, though the browser may break a line after the hyphen or the sign. A word joined by one («Fernández-Villaverde») may break there, as print breaks it. */
  whole: boolean;
}

const JOINED = /[\p{L}\p{N}]-[\p{L}\p{N}]/u;
/** A sign that opens the piece, or only follows an opening mark, with its currency or its figure right after it. */
const SIGNED = /^[^\p{L}\p{N}\s]*[-+\u2212][\p{Sc}\p{L}\p{N}]/u;
/** White space where a line may break: not the no-break spaces that hold an amount to its currency. */
const SPACES = /([^\S\u00A0\u202F]+)/;

/** `text` cut at its spaces into what may wrap and what reads as one datum, the words in between kept together. */
export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  for (const piece of text.split(SPACES)) {
    if (!piece) continue;
    const whole = /\d/.test(piece) && (JOINED.test(piece) || SIGNED.test(piece));
    const last = parts.at(-1);
    if (last && !last.whole && !whole) last.text += piece;
    else parts.push({ text: piece, whole });
  }
  return parts;
}
