// The choice between the assistant's two modes, for the bar's button of each one.
import { computed, type ComputedRef } from 'vue';

import { keepMode } from './browserMode';
import { assistantConfig } from './config';
import type { AssistantMode } from './history';
import { browserStorage, useAssistant } from './state';

export interface AssistantModeChoice {
  /** The mode of the open conversation. */
  mode: ComputedRef<AssistantMode>;
  /** Whether the host has the browser mode: without it there is nothing to choose. */
  available: boolean;
  /** Whether the browser mode is the only one: then there is nothing to choose either. */
  only: boolean;
  /** Remembers `mode` on the device; when the open conversation is of the other one, starts a new one. */
  choose: (mode: AssistantMode) => void;
}

export function useAssistantMode(): AssistantModeChoice {
  const assistant = useAssistant();
  const { browser } = assistantConfig();
  const available = browser !== undefined;
  const only = browser?.only === true;
  const mode = computed(() => assistant.state.thread.mode);
  return {
    mode,
    available,
    only,
    choose(chosen) {
      if (!available || only) return;
      keepMode(chosen, browserStorage('localStorage'));
      if (mode.value !== chosen) assistant.newConversation();
    },
  };
}
