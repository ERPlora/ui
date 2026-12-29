<script setup lang="ts">
// Pressed while open with `aria-pressed`, because `ion-button` follows no `aria-expanded` once painted. Shown only to a
// person the host lets use the assistant (`AssistantConfig.canUse`; whoever is signed in when it says nothing). Listed
// in the bar's «⋮» on a phone, it is a row with its label and opens the panel once the menu has gone (TopbarButton).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useSession } from '../../shell/session';
import TopbarButton from '../../shell/TopbarButton.vue';
import { assistantConfig } from './config';
import { MODE_ICONS } from './icons';
import { useAssistant } from './state';

const { t } = useI18n({ useScope: 'global' });
const session = useSession();
const assistant = useAssistant();
const { canUse } = assistantConfig();
const allowed = computed(() => (canUse ? canUse(session) : true));
</script>

<template>
  <TopbarButton
    v-if="allowed"
    class="assistant-button"
    data-testid="assistant-button"
    :icon="MODE_ICONS[assistant.state.thread.mode]"
    :label="t('assistant.open')"
    :pressed="assistant.state.open"
    :color="assistant.state.open ? 'primary' : undefined"
    @press="assistant.toggle()"
  />
</template>
