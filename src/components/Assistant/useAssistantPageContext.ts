// What the open page has open («Cena de empresa · Lucía Ferrer»), said in a line at the top of the assistant's panel.
// Ionic keeps a page mounted under the one opened over it, so a page declares it from its mount and each time the person
// comes back to it, until it is left or closed; of the pages that declare, the one the person came to last says it.
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { type MaybeRefOrGetter, onBeforeUnmount, onMounted, shallowReactive, toValue } from 'vue';

export interface AssistantPageContext {
  /** Its icon, by its Iconify name (`ion:mail-outline`). */
  icon: string;
  title: string;
  subtitle?: string;
  /** What the panel asks while its conversation is empty («What do you want to answer?»), in place of the host's start. */
  prompt?: string;
  /** Beside `prompt`, a request the person sends with a tap. */
  suggestion?: string;
  /** The words of the assistant's box while it is empty («Ask for a change»), in place of its own. */
  placeholder?: string;
}

interface Declared {
  context: () => AssistantPageContext | null | undefined;
}

/** The pages that declare, the one the person came to last at the end. */
const declared = shallowReactive<Declared[]>([]);

function withdraw(page: Declared): void {
  const at = declared.indexOf(page);
  if (at >= 0) declared.splice(at, 1);
}

function declare(page: Declared): void {
  withdraw(page);
  declared.push(page);
}

/** What the open page has open; none when it declares nothing. Reactive: a computed of it follows the page. */
export function openPageContext(): AssistantPageContext | null {
  return declared.at(-1)?.context() ?? null;
}

export function useAssistantPageContext(context: MaybeRefOrGetter<AssistantPageContext | null | undefined>): void {
  const page: Declared = { context: () => toValue(context) };
  onMounted(() => declare(page));
  onIonViewWillEnter(() => declare(page));
  onIonViewDidLeave(() => withdraw(page));
  onBeforeUnmount(() => withdraw(page));
}
