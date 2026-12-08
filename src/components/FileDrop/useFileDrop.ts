// Files dragged from the computer and dropped on an element to upload them: the element takes them, and the rest of
// its page keeps the browser from opening a file dropped there, which would lose the screen.
import { type MaybeRefOrGetter, onBeforeUnmount, onMounted, type Ref, shallowRef, toValue, watch } from 'vue';

export interface FileDropOptions {
  /** Whether the element takes files now; when not, nothing listens and drags are left alone. */
  enabled: MaybeRefOrGetter<boolean>;
  onFiles: (files: File[]) => void;
}

const DRAG_EVENTS = ['dragenter', 'dragover', 'dragleave', 'drop'] as const;

const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

/** The innermost element under the pointer, inside Ionic's shadow DOM too. */
const origin = (event: DragEvent): EventTarget | null => event.composedPath()[0] ?? event.target;

/**
 * Takes the files dropped anywhere on `zone` while its Ionic page is on screen (a page Ionic keeps behind the one on
 * screen is left alone). `dropping` says whether files are being dragged over it.
 */
export function useFileDrop(zone: Readonly<Ref<HTMLElement | null>>, options: FileDropOptions) {
  const dropping = shallowRef(false);
  // Chrome fires `dragenter` on the element entered before `dragleave` on the one left: a `dragleave` from the
  // element last entered means the files left the window, or the drag was let go.
  let entered: EventTarget | null = null;

  const takes = (event: DragEvent): boolean =>
    carriesFiles(event) && zone.value !== null && !zone.value.closest('.ion-page-hidden');
  const inside = (event: DragEvent): boolean => zone.value !== null && event.composedPath().includes(zone.value);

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
      if (inside(event)) options.onFiles(Array.from(event.dataTransfer?.files ?? []));
      return;
    }
    if (event.type === 'dragenter') entered = origin(event);
    dropping.value = inside(event);
    if (event.dataTransfer) event.dataTransfer.dropEffect = dropping.value ? 'copy' : 'none';
  }

  function listen(on: boolean): void {
    for (const type of DRAG_EVENTS) {
      if (on) window.addEventListener(type, handle);
      else window.removeEventListener(type, handle);
    }
    if (!on) settle();
  }

  onMounted(() => {
    if (toValue(options.enabled)) listen(true);
    watch(() => toValue(options.enabled), listen, { flush: 'sync' });
  });
  onBeforeUnmount(() => listen(false));

  return { dropping };
}
