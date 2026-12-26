/** The widths of the letters unlike the others, and the width of the others, in ems. */
const LETTERS: readonly (readonly [RegExp, number])[] = [
  [/[MWmw]/, 0.95],
  [/-/, 0.5],
  [/[fijlt\s.,:·]/, 0.4],
  [/\p{Lu}/u, 0.75],
  [/[\d€]/, 0.66],
];
const OTHER_LETTER = 0.61;

/** How wide a bold text is at most, in ems: a little over what the fonts of a tablet or a desktop take. */
export function boldWidth(text: string): number {
  return [...text].reduce((width, letter) => width + (LETTERS.find(([kind]) => kind.test(letter))?.[1] ?? OTHER_LETTER), 0);
}
