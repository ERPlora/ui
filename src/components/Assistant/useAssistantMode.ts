// The choice between the assistant's two modes, for the panel that offers it.
import { computed, type ComputedRef } from 'vue';

import { useLiveClient } from '../../sdk/live-client';
import { keepMode } from './browserMode';
import { assistantConfig } from './config';
import type { AssistantMode } from './history';
import { browserStorage, useAssistant } from './state';

export interface AssistantModeChoice {
  /** The mode of the open conversation. */
  mode: ComputedRef<AssistantMode>;
  /** Whether the host has the browser mode: without it there is nothing to choose. */
  available: boolean;
  /** Remembers `mode` on the device; when the open conversation is of the other one, starts a new one. */
  choose: (mode: AssistantMode) => void;
}

/** Called from the panel's `setup()`: it also hands the page's client to the assistant, for the browser mode's turns. */
export function useAssistantMode(): AssistantModeChoice {
  const assistant = useAssistant();
  const available = assistantConfig().browser !== undefined;
  const mode = computed(() => assistant.state.thread.mode);
  assistant.setClient(useLiveClient());
  return {
    mode,
    available,
    choose(chosen) {
      if (!available) return;
      keepMode(chosen, browserStorage('localStorage'));
      if (mode.value !== chosen) assistant.newConversation();
    },
  };
}
