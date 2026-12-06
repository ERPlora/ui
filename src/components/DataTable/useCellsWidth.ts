import { onBeforeUnmount, ref, watch } from 'vue';

/** A computed length in px ('8px'); 'normal' or nothing is 0. */
export const cssPx = (length: string): number => parseFloat(length) || 0;

/** The left and right `margin`, `padding` or `border` of a computed style, in px. */
export function sidesPx(style: CSSStyleDeclaration, edge: 'margin' | 'padding' | 'border'): number {
  const [start, end] = edge === 'border' ? ['borderLeftWidth', 'borderRightWidth'] as const : [`${edge}Left`, `${edge}Right`] as const;
  return cssPx(style[start]) + cssPx(style[end]);
}

/** A kind of cell to measure in the box. */
export interface CellsMeasure {
  /** The cells, inside the box. */
  selector: string;
  /** What one cell needs, in CSS px; 0 while it holds nothing the browser has laid out. */
  need: (cell: HTMLElement) => number;
  /** The elements of a cell whose size changes what it needs. */
  parts: (cell: HTMLElement) => Element[];
}

/** The widest need of a kind of cell in the box, measured as it is painted: whenever a row comes, goes or changes its
 *  text, and whenever a part of a cell changes size (Ionic hydrating a control, a font arriving, another language).
 *  0 with nothing to measure. */
export function useCellsWidth(box: () => HTMLElement | null, kind: CellsMeasure) {
  const measured = ref(0);
  const watched = new Set<Element>();
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
  const rows = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(track);

  function cells(): HTMLElement[] {
    return [...(box()?.querySelectorAll<HTMLElement>(kind.selector) ?? [])];
  }
  function measure(): void {
    measured.value = Math.max(0, ...cells().map(kind.need));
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
    measure();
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
  onBeforeUnmount(() => {
    rows?.disconnect();
    sizes?.disconnect();
  });

  return { measured };
}
