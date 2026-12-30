<script setup lang="ts">
// Pressed while open with `aria-pressed`, because `ion-button` follows no `aria-expanded` once painted. Shown only to a
// person the host lets use the assistant (`AssistantConfig.canUse`; whoever is signed in when it says nothing). Listed
// in the bar's «⋮» on a phone, it is a row with its label and opens the panel once the menu has gone (TopbarButton).
// With `mode` it is the button of that mode, and the one of the browser is there only where the host has that mode. Where
// the browser's is the only one, the server's is not there and the browser's is just the assistant's.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useSession } from '../../shell/session';
import TopbarButton from '../../shell/TopbarButton.vue';
import { assistantConfig } from './config';
import type { AssistantMode } from './history';
import { modeIcon } from './icons';
import { useAssistant } from './state';
import { useAssistantMode } from './useAssistantMode';

const props = defineProps<{ mode?: AssistantMode }>();

const { t } = useI18n({ useScope: 'global' });
const session = useSession();
const assistant = useAssistant();
const { mode: openMode, available, only, choose } = useAssistantMode();
const { canUse } = assistantConfig();
const hasMode = computed(() => (props.mode === 'browser' ? available : !(only && props.mode === 'server')));
/** The browser's own button, told apart from the server's beside it. */
const ownButton = computed(() => props.mode === 'browser' && !only);
const allowed = computed(() => hasMode.value && (canUse ? canUse(session) : true));
const pressed = computed(() => assistant.state.open && (!props.mode || props.mode === openMode.value));

function press(): void {
  const open = !pressed.value;
  if (props.mode) choose(props.mode);
  assistant.setOpen(open);
}
</script>

<template>
  <TopbarButton
    v-if="allowed"
    class="assistant-button"
    :data-testid="ownButton ? 'assistant-button-browser' : 'assistant-button'"
    :icon="modeIcon(mode ?? openMode, only)"
    :label="t(ownButton ? 'assistant.openBrowser' : 'assistant.open')"
    :pressed="pressed"
    :color="pressed ? 'primary' : undefined"
    @press="press"
  />
</template>
