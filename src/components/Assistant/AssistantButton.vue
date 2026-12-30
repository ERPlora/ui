<script setup lang="ts">
// Pressed while open with `aria-pressed`, because `ion-button` follows no `aria-expanded` once painted. Shown only to a
// person the host lets use the assistant (`AssistantConfig.canUse`; whoever is signed in when it says nothing). Listed
// in the bar's «⋮» on a phone, it is a row with its label and opens the panel once the menu has gone (TopbarButton).
// With `mode` it is the button of that mode, and the one of the browser is there only where the host has that mode.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useSession } from '../../shell/session';
import TopbarButton from '../../shell/TopbarButton.vue';
import { assistantConfig } from './config';
import type { AssistantMode } from './history';
import { MODE_ICONS } from './icons';
import { useAssistant } from './state';
import { useAssistantMode } from './useAssistantMode';

const props = defineProps<{ mode?: AssistantMode }>();

const { t } = useI18n({ useScope: 'global' });
const session = useSession();
const assistant = useAssistant();
const { mode: openMode, available, choose } = useAssistantMode();
const { canUse } = assistantConfig();
const allowed = computed(() => (props.mode !== 'browser' || available) && (canUse ? canUse(session) : true));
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
    :data-testid="mode === 'browser' ? 'assistant-button-browser' : 'assistant-button'"
    :icon="MODE_ICONS[mode ?? openMode]"
    :label="t(mode === 'browser' ? 'assistant.openBrowser' : 'assistant.open')"
    :pressed="pressed"
    :color="pressed ? 'primary' : undefined"
    @press="press"
  />
</template>
