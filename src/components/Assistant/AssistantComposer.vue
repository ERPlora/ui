<script setup lang="ts">
// The assistant's box (`MessageComposer`), with its microphone, the files it reads and «Stop» while it answers. A
// refusal (type, size, microphone, an empty dictation) is one line above the box until the next try. A dictation lands in
// the box after what was written and is never sent by itself. What is written outlives the panel (it is the assistant's
// `draft`).
import { IonButton, IonIcon, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { base64Of, MessageComposer } from '../MessageComposer';
import { useDictation } from './dictation';
import { ASSISTANT_ICONS } from './icons';
import { assistantConfig } from './config';
import { acceptOf, browserVoice, bytesOf, fileProblem, mimeOf, type Problem, type VoiceEnv } from './input';
import { useAssistant } from './state';

const props = withDefaults(defineProps<{ offline: boolean; voice?: VoiceEnv }>(), { voice: () => browserVoice() });

const { t } = useI18n({ useScope: 'global' });
const assistant = useAssistant();
const state = assistant.state;

const toolFiles = assistantConfig().toolFiles ?? [];
const accept = acceptOf(toolFiles);
const problem = shallowRef<Problem | null>(null);
const dictation = useDictation({
  voice: () => props.voice,
  onProblem: (reason) => {
    problem.value = { key: `assistant.voice.${reason}`, values: {} };
  },
});
const { available: canDictate, recording, transcribing } = dictation;

const micLabel = computed(() => {
  if (recording.value) return t('assistant.stopRecording');
  return transcribing.value ? t('assistant.transcribing') : t('assistant.dictate');
});
const canSend = computed(() => !props.offline && !state.busy && (state.draft.trim() !== '' || state.files.length > 0));

function send(): void {
  if (!canSend.value) return;
  problem.value = null;
  void assistant.ask(state.draft);
}

async function attach(picked: File[]): Promise<void> {
  let total = state.files.reduce((sum, file) => sum + bytesOf(file.data), 0);
  let refused: Problem | null = null;
  for (const file of picked) {
    const why = fileProblem(file, total, toolFiles);
    if (why) {
      refused ??= why;
      continue;
    }
    try {
      const data = await base64Of(file);
      state.files.push({ name: file.name, mime: mimeOf(file, toolFiles), data });
      total += file.size;
    } catch {
      refused ??= { key: 'assistant.files.unreadable', values: { name: file.name } };
    }
  }
  problem.value = refused;
}

function remove(index: number): void {
  state.files.splice(index, 1);
}

function toggleMic(): void {
  problem.value = null;
  void dictation.toggle();
}
</script>

<template>
  <MessageComposer
    v-model="state.draft"
    class="assistant-composer"
    testid="assistant"
    name="assistant-message"
    attach-icon="lucide:paperclip"
    send-icon="lucide:send"
    :label="t('assistant.placeholder')"
    :maxlength="16000"
    :attach-label="t('assistant.attach')"
    :send-label="t('assistant.send')"
    :can-send="canSend"
    :attach-disabled="state.busy"
    :accept="accept"
    @send="send"
    @files="attach"
  >
    <template #above>
      <p
        v-if="problem"
        class="assistant-composer-problem"
        role="alert"
        data-testid="assistant-composer-problem"
      >
        {{ t(problem.key, problem.values) }}
      </p>
      <ul
        v-if="state.files.length"
        class="assistant-composer-files"
      >
        <li
          v-for="(file, index) in state.files"
          :key="`${index}-${file.name}`"
          class="assistant-composer-file"
        >
          <ion-icon
            :src="ASSISTANT_ICONS.attach"
            aria-hidden="true"
          />
          <span
            class="assistant-composer-file-name"
            data-testid="assistant-file"
          >{{ file.name }}</span>
          <button
            type="button"
            class="assistant-composer-file-remove"
            :aria-label="t('assistant.removeFile')"
            :title="t('assistant.removeFile')"
            :data-testid="`assistant-file-remove-${index}`"
            @click="remove(index)"
          >
            <HubIcon name="ion:close-outline" />
          </button>
        </li>
      </ul>
    </template>
    <template #tools>
      <ion-button
        v-if="canDictate"
        fill="clear"
        size="small"
        class="assistant-composer-tool"
        data-testid="assistant-mic"
        :color="recording ? 'danger' : 'medium'"
        :disabled="state.busy || transcribing"
        :aria-label="micLabel"
        :title="micLabel"
        :aria-pressed="recording ? 'true' : 'false'"
        @click="toggleMic"
      >
        <ion-spinner
          v-if="transcribing"
          slot="icon-only"
          name="crescent"
        />
        <ion-icon
          v-else
          slot="icon-only"
          :src="recording ? ASSISTANT_ICONS.stop : ASSISTANT_ICONS.mic"
          aria-hidden="true"
        />
      </ion-button>
    </template>
    <template
      v-if="state.busy"
      #send
    >
      <ion-button
        fill="outline"
        class="assistant-composer-stop"
        data-testid="assistant-stop"
        :aria-label="t('assistant.stop')"
        :title="t('assistant.stop')"
        @click="assistant.stop()"
      >
        <ion-icon
          slot="icon-only"
          :src="ASSISTANT_ICONS.stop"
          aria-hidden="true"
        />
      </ion-button>
    </template>
  </MessageComposer>
</template>

<style scoped>
.assistant-composer {
  padding: 8px 10px calc(8px + var(--ion-safe-area-bottom, 0px));
  border-top: 1px solid var(--ion-border-color, #e5e7eb);
  background: var(--ion-card-background, var(--ion-background-color, #fff));
}
.assistant-composer-problem {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--ion-color-danger-shade, #b42318);
}
.assistant-composer-files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.assistant-composer-file {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 4px 2px 8px;
  border-radius: 999px;
  background: var(--ion-color-light, #f4f5f8);
  font-size: 0.8rem;
}
.assistant-composer-file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.assistant-composer-file-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.assistant-composer-tool {
  flex: none;
  margin: 0;
  --padding-start: 6px;
  --padding-end: 6px;
}
.assistant-composer-stop {
  flex: none;
  margin: 0;
  min-height: 42px;
  --border-radius: 10px;
}
</style>
