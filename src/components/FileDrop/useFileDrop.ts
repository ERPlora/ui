// Files dragged from the computer and dropped anywhere on a page to upload them: while it is on, the whole page takes
// them, so the browser never opens one and loses the screen.
import { type MaybeRefOrGetter, onBeforeUnmount, onMounted, type Ref, shallowRef, toValue, watch } from 'vue';

export interface FileDropOptions {
  /** Whether the page takes files now; when not, nothing listens and drags are left alone. */
  enabled: MaybeRefOrGetter<boolean>;
  onFiles: (files: File[]) => void;
}

const DRAG_EVENTS = ['dragenter', 'dragover', 'dragleave', 'drop'] as const;

const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

/** The innermost element under the pointer, inside Ionic's shadow DOM too. */
const origin = (event: DragEvent): EventTarget | null => event.composedPath()[0] ?? event.target;

/** Who takes the drops of the screen: the first one turned on whose page is on screen. */
const takers: (() => boolean)[] = [];

/**
 * Takes the files dropped anywhere on the screen while the Ionic page of `anchor` is on it (a page Ionic keeps behind
 * the one on screen is left alone). `dropping` says whether files are being dragged over the screen.
 */
export function useFileDrop(anchor: Readonly<Ref<HTMLElement | null>>, options: FileDropOptions) {
  const dropping = shallowRef(false);
  // Chrome fires `dragenter` on the element entered before `dragleave` on the one left: a `dragleave` from the
  // element last entered means the files left the window, or the drag was let go.
  let entered: EventTarget | null = null;

  const onScreen = (): boolean => anchor.value !== null && !anchor.value.closest('.ion-page-hidden');
  const takes = (event: DragEvent): boolean => carriesFiles(event) && takers.find((taker) => taker()) === onScreen;

  function settle(): void {
    entered = null;
    dropping.value = false;
  }

  function handle(event: DragEvent): void {
    if (event.type === 'dragleave') {
      if (origin(event) === entered) settle();
      return;
    }
    if (!takes(event)) return;
    event.preventDefault();
    if (event.type === 'drop') {
      settle();
      options.onFiles(Array.from(event.dataTransfer?.files ?? []));
      return;
    }
    if (event.type === 'dragenter') entered = origin(event);
    dropping.value = true;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }

  function listen(on: boolean): void {
    for (const type of DRAG_EVENTS) {
      if (on) window.addEventListener(type, handle);
      else window.removeEventListener(type, handle);
    }
    const index = takers.indexOf(onScreen);
    if (on && index < 0) takers.push(onScreen);
    if (!on && index >= 0) takers.splice(index, 1);
    if (!on) settle();
  }

  onMounted(() => {
    if (toValue(options.enabled)) listen(true);
    watch(() => toValue(options.enabled), listen, { flush: 'sync' });
  });
  onBeforeUnmount(() => listen(false));

  return { dropping };
}
