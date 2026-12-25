// Whether the bar's title has room beside the view's actions at any width, as Android's app bar shows an action only
// «if room»: a screen wider than a phone can still leave a long title too little room beside actions with words, and a
// touch screen shows no tooltip to read it whole.
import { nextTick, onBeforeUnmount, type Ref, watch } from 'vue';

import { crowdedBar } from './bar-folded';

/** Whether the bar's title is cut: lines past its two, or a word wider than its room. */
export function titleCut(title: HTMLElement): boolean {
  return title.scrollHeight > title.clientHeight + 1 || title.scrollWidth > title.clientWidth + 1;
}

/** Whether folding the view's `count` actions, the first buttons at the end of `bar`, into «⋮» gives the title room:
 *  two or more, or one with its label. One with only its icon takes the room «⋮» would. By selector: Ionic's scoped
 *  elements redefine `children` and `childNodes`. */
function foldFrees(bar: Element, count: number): boolean {
  const actions = [...bar.querySelectorAll(':scope > ion-buttons[slot="end"] > *')].slice(0, count);
  return actions.length > 1 || (actions.length === 1 && !actions[0].querySelector('[slot="icon-only"]'));
}

/**
 * True while the view's actions have to fold into «⋮» so the title of the bar reads: they left it cut, and folding them
 * frees room. Once folded they stay so, the title then whole, until the bar grows wider than where they folded or the
 * title changes; then they are tried in the bar again. `actions` counts the view's actions the bar shows. The page that
 * asked (useBarFolded) reads the same answer.
 */
export function useCrowdedTitle(title: Ref<HTMLElement | null>, text: () => string, actions: () => number): Ref<boolean> {
  const crowded = crowdedBar();
  let foldedAt = 0;
  const bar = (): HTMLElement | null => title.value?.closest<HTMLElement>('ion-toolbar') ?? null;

  function tryAgain(): void {
    crowded.value = false;
    void nextTick(check);
  }
  function check(): void {
    const box = bar();
    const width = box?.clientWidth ?? 0;
    // A page Ionic keeps hidden under the next one measures 0: its bar stays as it was.
    if (!box || !title.value || width <= 0) return;
    if (crowded.value) {
      if (width > foldedAt) tryAgain();
      return;
    }
    if (titleCut(title.value) && foldFrees(box, actions())) {
      foldedAt = width;
      crowded.value = true;
    }
  }

  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => check());
  watch(
    title,
    (el) => {
      sizes?.disconnect();
      const box = bar();
      if (el) sizes?.observe(el);
      if (box) sizes?.observe(box);
      check();
    },
    { immediate: true, flush: 'post' },
  );
  watch(text, tryAgain, { flush: 'post' });
  onBeforeUnmount(() => sizes?.disconnect());
  return crowded;
}
