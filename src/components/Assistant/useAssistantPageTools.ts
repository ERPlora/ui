// What a page offers the assistant while it is the one open: Ionic keeps a page mounted under the one opened over it,
// so it offers its tools from its mount and each time the person comes back to it, until it is left or closed.
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { type MaybeRefOrGetter, onBeforeUnmount, onMounted, toValue } from 'vue';

import { type AssistantPageTool, offerPageTools, type PageOffer, withdrawPageTools } from './pageTools';

export function useAssistantPageTools(tools: MaybeRefOrGetter<readonly AssistantPageTool[]>): void {
  const page: PageOffer = { tools: () => toValue(tools) };
  const offer = () => offerPageTools(page);
  const withdraw = () => withdrawPageTools(page);
  onMounted(offer);
  onIonViewWillEnter(offer);
  onIonViewDidLeave(withdraw);
  onBeforeUnmount(withdraw);
}
