export interface TitlePart {
  text: string;
  /** A number or code joined by a hyphen («20261231-0005», «F2026-000001»): one datum, though the browser may break a
   *  line after its hyphen. A word joined by one («Fernández-Villaverde») may break there, as print breaks it. */
  whole: boolean;
}

const JOINED = /[\p{L}\p{N}]-[\p{L}\p{N}]/u;

/** `title` cut at its spaces into what may wrap and what reads as one datum, the words in between kept together. */
export function titleParts(title: string): TitlePart[] {
  const parts: TitlePart[] = [];
  for (const text of title.split(/(\s+)/)) {
    if (!text) continue;
    const whole = /\d/.test(text) && JOINED.test(text);
    const last = parts.at(-1);
    if (last && !last.whole && !whole) last.text += text;
    else parts.push({ text, whole });
  }
  return parts;
}
