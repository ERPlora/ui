<script setup lang="ts">
// The microphone of a box written by voice: the assistant's and a screen's own. It is its icon alone, red while it
// listens. Each tap clears what it said before (`problem` with `null`); the screen says a new problem in a line by its
// box, in the assistant's words (`assistant.voice.<problem>`).
import { IonButton, IonIcon } from '@ionic/vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { type DictationOptions, type DictationProblem, useDictation } from './dictation';
import { ASSISTANT_ICONS } from './icons';
import { browserVoice, type VoiceEnv } from './input';

const props = withDefaults(
  defineProps<{
    /** Where the words heard land; the assistant's box when not given. */
    into?: (words: string) => void;
    disabled?: boolean;
    voice?: VoiceEnv;
    testid?: string;
  }>(),
  { into: undefined, disabled: false, voice: () => browserVoice(), testid: 'dictate' },
);
const emit = defineEmits<{ problem: [problem: DictationProblem | null] }>();

const { t } = useI18n({ useScope: 'global' });
const options: DictationOptions = { voice: () => props.voice, onProblem: (problem) => emit('problem', problem) };
if (props.into) options.into = (words) => props.into?.(words);
const dictation = useDictation(options);
const { available, recording, starting } = dictation;

const label = computed(() => (recording.value ? t('assistant.stopRecording') : t('assistant.dictate')));

function tap(): void {
  emit('problem', null);
  dictation.toggle();
}
</script>

<template>
  <ion-button
    v-if="available"
    fill="clear"
    size="small"
    class="dictate-button"
    :data-testid="testid"
    :color="recording ? 'danger' : 'medium'"
    :disabled="disabled || starting"
    :aria-label="label"
    :title="label"
    :aria-pressed="recording ? 'true' : 'false'"
    @click="tap"
  >
    <ion-icon
      slot="icon-only"
      :src="recording ? ASSISTANT_ICONS.stop : ASSISTANT_ICONS.mic"
      aria-hidden="true"
    />
  </ion-button>
</template>

<style scoped>
.dictate-button {
  flex: none;
  margin: 0;
  --padding-start: 6px;
  --padding-end: 6px;
}
</style>
