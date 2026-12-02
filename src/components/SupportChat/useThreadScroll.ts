// Where a conversation is looked at: at its end, following what arrives (and a picture that grows once loaded, or the
// on-screen keyboard that shrinks the box), until the person goes up to read. Earlier messages arrive above what they
// read without moving it.
import { nextTick, onBeforeUnmount, type Ref, watch } from 'vue';

/** How far from the end still counts as being at it, in pixels. */
const AT_THE_END = 40;

export function useThreadScroll(
  box: Readonly<Ref<HTMLElement | null>>,
  content: Readonly<Ref<HTMLElement | null>>,
  ids: () => readonly string[],
) {
  let following = true;
  let lastTop = 0;
  let observer: ResizeObserver | null = null;

  function goTo(element: HTMLElement, top: number): void {
    element.scrollTop = top;
    lastTop = element.scrollTop;
  }

  function follow(): void {
    if (following && box.value) goTo(box.value, box.value.scrollHeight);
  }

  /** Only going up stops following: the thread also grows between a scroll of ours and the browser telling it. */
  function onScroll(): void {
    const element = box.value;
    if (!element) return;
    const atTheEnd = element.scrollHeight - element.scrollTop - element.clientHeight <= AT_THE_END;
    if (atTheEnd) following = true;
    else if (element.scrollTop < lastTop) following = false;
    lastTop = element.scrollTop;
  }

  function detach(element: HTMLElement | null | undefined): void {
    element?.removeEventListener('scroll', onScroll);
    observer?.disconnect();
    observer = null;
  }

  // The thread may appear after the chat: it waits for its messages.
  watch(
    box,
    (element, before) => {
      detach(before);
      if (!element) return;
      element.addEventListener('scroll', onScroll, { passive: true });
      observer = new ResizeObserver(follow);
      observer.observe(element);
      if (content.value) observer.observe(content.value);
      follow();
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => detach(box.value));

  // Runs before the new messages are painted, while the box still measures what it did.
  watch(
    () => ids()[0],
    async () => {
      const element = box.value;
      if (!element || following) return;
      const below = element.scrollHeight - element.scrollTop;
      await nextTick();
      goTo(element, element.scrollHeight - below);
    },
  );

  /** Goes to the end and follows it from there. */
  function stick(): void {
    following = true;
    follow();
  }

  return { stick };
}
