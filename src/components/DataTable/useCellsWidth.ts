import { onBeforeUnmount, watch } from 'vue';

/** A computed length in px ('8px'); 'normal' or nothing is 0. */
export const cssPx = (length: string): number => parseFloat(length) || 0;

/** The left and right `margin`, `padding` or `border` of a computed style, in px. */
export function sidesPx(style: CSSStyleDeclaration, edge: 'margin' | 'padding' | 'border'): number {
  const [start, end] = edge === 'border' ? ['borderLeftWidth', 'borderRightWidth'] as const : [`${edge}Left`, `${edge}Right`] as const;
  return cssPx(style[start]) + cssPx(style[end]);
}

/** The text nodes under a node, in document order. Walked by `childNodes`, never a TreeWalker: one reads `firstChild`,
 *  which Ionic's scoped elements (an `ion-label`) redefine and, in a test's DOM, leave undefined until they are set up. */
export function textNodes(root: Node): Text[] {
  return root instanceof Text ? [root] : [...root.childNodes].flatMap(textNodes);
}

/** How wide a run of a text node is as painted: the widest box of each of its lines, added up, so a run a narrow
 *  column breaks over two lines still counts whole. A run cut by «…» comes as its whole box and, on the same line, the
 *  part on screen: it counts once, whole. */
export function runPx(node: Text, start: number, end: number): number {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const lines = new Map<number, number>();
  for (const rect of range.getClientRects()) lines.set(rect.top, Math.max(lines.get(rect.top) ?? 0, rect.width));
  return [...lines.values()].reduce((sum, px) => sum + px, 0);
}

/** Where to find a kind of cell in the box. */
export interface CellsKind {
  /** The cells, inside the box. */
  selector: string;
  /** The elements of a cell whose size changes what it needs. */
  parts: (cell: HTMLElement) => Element[];
}

/** Hands `measure` the cells of a kind in the box as they are painted: whenever a row comes, goes or changes its text,
 *  whenever a part of a cell changes size (Ionic hydrating a control, another language) and whenever a font arrives,
 *  which widens a one-line text without resizing any box. Gives back a way to measure them again now. */
export function watchCells(box: () => HTMLElement | null, kind: CellsKind, measure: (cells: HTMLElement[]) => void): () => void {
  const watched = new Set<Element>();
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(run);
  const rows = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(track);
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;

  function cells(): HTMLElement[] {
    return [...(box()?.querySelectorAll<HTMLElement>(kind.selector) ?? [])];
  }
  function run(): void {
    measure(cells());
  }
  /** Watches the size of every part on screen, and only those. */
  function track(): void {
    const parts = new Set(cells().flatMap(kind.parts));
    for (const el of watched) {
      if (!parts.has(el)) sizes?.unobserve(el);
    }
    for (const el of parts) {
      if (!watched.has(el)) sizes?.observe(el);
    }
    watched.clear();
    parts.forEach((el) => watched.add(el));
    run();
  }
  watch(
    box,
    (el) => {
      rows?.disconnect();
      if (el) rows?.observe(el, { childList: true, characterData: true, subtree: true });
      track();
    },
    { immediate: true, flush: 'post' },
  );
  fonts?.addEventListener('loadingdone', run);
  onBeforeUnmount(() => {
    rows?.disconnect();
    sizes?.disconnect();
    fonts?.removeEventListener('loadingdone', run);
  });
  return run;
}
