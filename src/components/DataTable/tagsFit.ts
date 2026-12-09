export interface TagsFitInput {
  /** The width of each label, in their order. */
  tags: readonly number[];
  /** The width of the cell; 0 while it is not laid out. */
  room: number;
  gap: number;
  /** The width of the «+N». */
  rest: number;
}

/** How many labels a cell shows: all of them when they fit, else the first ones that fit beside the «+N», and never
 *  fewer than one, which then gives its own room. PURE. */
export function tagsThatFit({ tags, room, gap, rest }: TagsFitInput): number {
  const whole = tags.reduce((sum, width) => sum + width + gap, -gap);
  if (room <= 0 || whole <= room) return tags.length;
  let used = rest;
  let shown = 0;
  for (const width of tags) {
    used += gap + width;
    if (used > room) break;
    shown += 1;
  }
  return Math.max(1, shown);
}
