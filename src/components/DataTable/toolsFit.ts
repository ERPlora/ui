// Whether the list tools of a toolbar, each its own button, would push its row onto one more line than folded into a
// single «List actions» button. The row wraps item by item (flex-wrap), so its lines are counted the way the browser
// breaks them: each item at its size before it grows or shrinks, in the order they are laid out.

/** A tool button of the toolbar: a 44px square, as its stylesheet paints it. */
export const TOOL_PX = 44;

/** The toolbar's row: its width, the gap between items and each item's size; `null` is the list tools. */
export interface BarLayout {
  width: number;
  gap: number;
  items: (number | null)[];
}

/** How many lines a wrapping row `width` px wide lays out items of these sizes on, `gap` px apart. */
export function flexLines(sizes: readonly number[], width: number, gap: number): number {
  let lines = 0;
  let used = 0;
  for (const size of sizes) {
    if (lines > 0 && used + gap + size <= width) {
      used += gap + size;
    } else {
      lines += 1;
      used = size;
    }
  }
  return lines;
}

/** Each of `count` tools its own button would take the row onto more lines than one button for them all. */
export function toolsCrowd(layout: BarLayout, count: number): boolean {
  if (count < 2) return false;
  const lines = (tools: number): number => flexLines(layout.items.map((size) => size ?? tools), layout.width, layout.gap);
  return lines(count * TOOL_PX + (count - 1) * layout.gap) > lines(TOOL_PX);
}

const px = (value: string, otherwise: number): number => (value.endsWith('px') ? parseFloat(value) : otherwise);

/** An item's size before it grows or shrinks: its `flex-basis` when it gives one, else what it measures. */
function baseSize(el: HTMLElement, width: number): number {
  const style = getComputedStyle(el);
  const basis = style.flexBasis;
  const size = basis.endsWith('%') ? (width * parseFloat(basis)) / 100 : px(basis, el.offsetWidth);
  return Math.min(Math.max(size, px(style.minWidth, 0)), px(style.maxWidth, Infinity));
}

/** The row as the browser laid it out, `tools` being the list tools' element; `null` while it has no width. */
export function barLayout(bar: HTMLElement, tools: Element | null): BarLayout | null {
  const width = bar.clientWidth;
  if (!width) return null;
  const shown = ([...bar.children] as HTMLElement[])
    .map((el, index) => ({ el, index, style: getComputedStyle(el) }))
    .filter(({ style }) => style.display !== 'none')
    .sort((a, b) => (Number(a.style.order) || 0) - (Number(b.style.order) || 0) || a.index - b.index);
  return {
    width,
    gap: px(getComputedStyle(bar).columnGap, 0),
    items: shown.map(({ el }) => (el === tools ? null : baseSize(el, width))),
  };
}
