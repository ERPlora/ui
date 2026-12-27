// Test double of Ionic Vue's inline `IonModal` (an overlay only presents itself in a real browser,
// like the DataTable's `ion-popover`). It keeps the contract our dialogs rely on:
//   - the `ion-modal` element is always there (attributes on it); its content is mounted on presenting and stays
//     until `didDismiss`, inside `div.ion-delegate-host.ion-page`, as Ionic Vue renders it;
//   - `isOpen` true → `willPresent`, then `didPresent` on the next tick; false → `willDismiss` and
//     `didDismiss` (detail `{ role }`), which `holdLeaveAnimations()` holds back as Ionic's leave animation does;
//   - like Ionic's overlay manager, Escape on the document and a tap on the backdrop dismiss it with
//     role `backdrop` only when `backdropDismiss` is not false (`tapBackdrop()` is that tap);
//   - like Ionic's `canDismiss`: a function is asked on every dismissal but role `handler` (who calls
//     with it already asked), the closing of `isOpen` included, and the modal stays while it says
//     `false`; then the dismissal is a promise of whether it closed. `false` refuses them all.
// Use it with `vi.mock('@ionic/vue', …)` so every IonModal of the tree (also one rendered outside
// the test's mount, like `useConfirm`'s) is this one.
import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';

export interface IonModalStubApi {
  /** Ionic dismissing on its own (backdrop, Escape, hardware back), with that role: whether it closed, or the promise
   *  of it while a `canDismiss` function is asked. */
  dismiss(role?: string): boolean | Promise<boolean>;
  /** A tap on the backdrop: dismisses with role `backdrop` when `backdropDismiss` allows it. */
  tapBackdrop(): boolean | Promise<boolean>;
}

/** Ionic's `canDismiss` of `ion-modal`. */
type CanDismiss = boolean | ((data?: unknown, role?: string) => boolean | Promise<boolean>);

const APIS = new WeakMap<Element, IonModalStubApi>();

/** The stub behind an `ion-modal` element (`[data-stub="ion-modal"]`), wherever it was rendered. */
export function ionModalStubOf(el: Element | null): IonModalStubApi {
  const api = el ? APIS.get(el) : undefined;
  if (!api) throw new Error('not an IonModal stub');
  return api;
}

const dismissEvent = (type: string, role: string | undefined): CustomEvent =>
  new CustomEvent(type, { detail: { data: undefined, role } });

let heldLeaves: (() => void)[] | null = null;

/** From now on a closing modal stays mid-leave, as while Ionic plays its leave animation: `willDismiss` at once,
 *  `didDismiss` only when the function it gives back ends every held leave, which also stops holding them. */
export function holdLeaveAnimations(): () => void {
  heldLeaves = [];
  return () => {
    const held = heldLeaves ?? [];
    heldLeaves = null;
    for (const end of held) end();
  };
}

export const IonModalStub = defineComponent({
  name: 'IonModal',
  inheritAttrs: false,
  props: {
    isOpen: { type: Boolean, default: false },
    backdropDismiss: { type: Boolean, default: true },
    canDismiss: { type: [Boolean, Function] as unknown as () => CanDismiss, default: true },
  },
  emits: ['willPresent', 'didPresent', 'willDismiss', 'didDismiss'],
  setup(props, { attrs, slots, emit, expose }) {
    const presented = shallowRef(false);
    /** Its content: painted while presented and while its leave plays, as Ionic Vue keeps it until `didDismiss`. */
    const painted = shallowRef(false);

    function present(): void {
      if (presented.value) return;
      presented.value = true;
      painted.value = true;
      emit('willPresent');
      void nextTick().then(() => emit('didPresent'));
    }

    function close(role: string | undefined): boolean {
      if (!presented.value) return false;
      presented.value = false;
      emit('willDismiss', dismissEvent('willDismiss', role));
      const leave = () => {
        if (!presented.value) painted.value = false;
        emit('didDismiss', dismissEvent('didDismiss', role));
      };
      if (heldLeaves) heldLeaves.push(leave);
      else leave();
      return true;
    }

    function dismiss(role?: string): boolean | Promise<boolean> {
      if (!presented.value) return false;
      const can = props.canDismiss;
      if (role === 'handler' || can === true) return close(role);
      if (typeof can !== 'function') return false;
      // Ionic awaits whatever it answers.
      return Promise.resolve(can(undefined, role)).then((answer) => answer && close(role));
    }

    const tapBackdrop = (): boolean | Promise<boolean> => props.backdropDismiss && dismiss('backdrop');

    function onDocumentKeydown(event: KeyboardEvent): void {
      if (event.key === 'Escape') tapBackdrop();
    }

    const host = useTemplateRef<HTMLElement>('host');
    onMounted(() => {
      if (host.value) APIS.set(host.value, { dismiss, tapBackdrop });
      document.addEventListener('keydown', onDocumentKeydown);
      if (props.isOpen) present();
    });
    onBeforeUnmount(() => document.removeEventListener('keydown', onDocumentKeydown));
    watch(
      () => props.isOpen,
      (open) => void (open ? present() : dismiss()),
    );

    expose({ dismiss, tapBackdrop } satisfies IonModalStubApi);

    return () =>
      h(
        'div',
        { ...attrs, ref: 'host', 'data-stub': 'ion-modal', 'data-backdrop-dismiss': String(props.backdropDismiss) },
        painted.value ? [h('div', { class: 'ion-delegate-host ion-page' }, slots.default?.())] : [],
      );
  },
});

/** The factory of `vi.mock('@ionic/vue', …)`: Ionic Vue as it is, with this stub as its IonModal. */
export async function ionicVueWithModalStub(importOriginal: () => Promise<typeof import('@ionic/vue')>) {
  return { ...(await importOriginal()), IonModal: IonModalStub };
}
