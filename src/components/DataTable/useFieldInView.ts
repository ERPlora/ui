import { onBeforeUnmount, onMounted } from 'vue';

/** A field of the filters panel: its label, its box and what is painted under it (options found, a reason). */
const FIELD = '.data-table__drawer-body > *';
/** What Ionic reads on a box, as it or its clear button takes the focus, to leave it where it is. */
const SKIP_SCROLL_ASSIST = 'data-ionic-skip-scroll-assist';

/** Keeps the field with the cursor in view in the filters panel: when it takes the cursor, when the on-screen keyboard
 *  changes the room there is, and when the field grows (the options found under a search box). How far from the edge it
 *  stays, over the panel's footer, is its `scroll-margin` (DataTableFilterPanel.vue).
 *
 *  Ionic's own help with the keyboard stays out of the panel: it guesses a keyboard of 290 px, moves the page by that
 *  guess after the keyboard has opened, and keeps that much room under the page although an Android app's window has
 *  already shrunk, which lifts the panel's footer over its fields. */
export function useFieldInView(): { onFocusIn: (ev: FocusEvent) => void; onFocusOut: () => void } {
  let field: Element | null = null;
  let box: HTMLElement | null = null;
  // Its first notice comes once the field is laid out, not while the finger is still on the box.
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(bringIntoView);

  const boxesOf = (of: Element | null): HTMLInputElement[] => [...(of?.querySelectorAll('input') ?? [])];

  function bringIntoView(): void {
    if (!field || !box) return;
    // With no room for the whole field (a long list of options), what is under the box goes before the label, and the
    // box before both.
    for (const part of [field, field.lastElementChild ?? field, box]) part.scrollIntoView({ block: 'nearest' });
  }

  function onFocusOut(): void {
    sizes?.disconnect();
    boxesOf(field).forEach((one) => one.removeAttribute(SKIP_SCROLL_ASSIST));
    field = null;
    box = null;
  }

  function onFocusIn(ev: FocusEvent): void {
    onFocusOut();
    if (!(ev.target instanceof HTMLElement)) return;
    field = ev.target.closest(FIELD);
    if (!field) return;
    box = ev.target;
    boxesOf(field).forEach((one) => one.setAttribute(SKIP_SCROLL_ASSIST, 'true'));
    sizes?.observe(field);
  }

  // The part of the window the keyboard leaves in view: a window that shrinks for it and one it covers both say so here.
  onMounted(() => window.visualViewport?.addEventListener('resize', bringIntoView));
  onBeforeUnmount(() => {
    window.visualViewport?.removeEventListener('resize', bringIntoView);
    onFocusOut();
  });

  return { onFocusIn, onFocusOut };
}
