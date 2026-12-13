<script setup lang="ts">
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import en from './locales/en.json';
import es from './locales/es.json';
import type { InboxDraftState } from './types';

const props = withDefaults(
  defineProps<{
    attachable?: boolean;
    /** The file types offered (`<input type="file" accept>`); any by default. */
    accept?: string;
    assistant?: boolean;
    draftState?: InboxDraftState;
    /** When the draft was last saved, as the page writes it. */
    savedTime?: string;
    /** «Send» can be pressed. */
    sendable: boolean;
    sending?: boolean;
    disabled?: boolean;
    testid?: string;
  }>(),
  { attachable: false, accept: undefined, assistant: false, draftState: undefined, savedTime: '', sending: false, disabled: false, testid: undefined },
);

const emit = defineEmits<{ files: [files: File[]]; assist: []; discard: []; send: [] }>();

defineSlots<{
  /** The channel's own buttons, before «Discard». */
  tools?: () => unknown;
  /** «Send later», right before «Send»; `sendable` says whether the message can go now. */
  later?: (props: { sendable: boolean }) => unknown;
}>();

const picker = useTemplateRef<HTMLInputElement>('picker');
const locked = computed(() => props.disabled || props.sending);
const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);
const sendLabel = computed(() => t(props.sending ? 'inbox.composer.sendingLabel' : 'inbox.composer.send'));

const STATUS: Record<InboxDraftState, string> = { saving: 'saving', saved: 'saved', failed: 'saveFailed' };
const status = computed(() => {
  if (props.sending) return t('inbox.composer.sending');
  return props.draftState ? t(`inbox.composer.${STATUS[props.draftState]}`, { time: props.savedTime }) : '';
});

function onPicked(event: Event): void {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  // Ready for the next choice, the same file included.
  input.value = '';
  if (files.length) emit('files', files);
}
</script>

<template>
  <div class="inbox-composer-foot">
    <template v-if="attachable">
      <input
        ref="picker"
        type="file"
        hidden
        multiple
        tabindex="-1"
        aria-hidden="true"
        :accept="accept"
        :data-testid="part('attach-input')"
        @change="onPicked"
      >
      <ion-button
        fill="clear"
        color="medium"
        :disabled="locked"
        :aria-label="t('inbox.composer.attach')"
        :title="t('inbox.composer.attach')"
        :data-testid="part('attach')"
        @click="picker?.click()"
      >
        <HubIcon
          slot="icon-only"
          name="ion:attach-outline"
        />
      </ion-button>
    </template>
    <ion-button
      v-if="assistant"
      fill="clear"
      color="medium"
      :disabled="locked"
      :aria-label="t('inbox.composer.assistant')"
      :title="t('inbox.composer.assistant')"
      :data-testid="part('assistant')"
      @click="emit('assist')"
    >
      <HubIcon
        slot="icon-only"
        name="ion:sparkles-outline"
      />
    </ion-button>
    <slot name="tools" />
    <ion-button
      fill="clear"
      color="medium"
      :disabled="locked"
      :aria-label="t('inbox.composer.discard')"
      :title="t('inbox.composer.discard')"
      :data-testid="part('discard')"
      @click="emit('discard')"
    >
      <HubIcon
        slot="icon-only"
        name="ion:trash-outline"
      />
    </ion-button>
    <span class="inbox-composer-foot__grow" />
    <span
      class="inbox-composer-foot__status"
      role="status"
      :data-state="sending ? 'sending' : draftState"
      :data-testid="part('status')"
    >{{ status }}</span>
    <span class="inbox-composer-foot__send">
      <slot
        name="later"
        :sendable="sendable"
      />
      <ion-button
        class="inbox-composer-foot__send-button"
        :disabled="!sendable"
        :aria-label="sendLabel"
        :title="sendLabel"
        :data-testid="part('send')"
        @click="emit('send')"
      >
        <ion-spinner
          v-if="sending"
          slot="icon-only"
          name="crescent"
          aria-hidden="true"
        />
        <HubIcon
          v-else
          slot="icon-only"
          name="ion:send"
        />
      </ion-button>
    </span>
  </div>
</template>

<style scoped>
.inbox-composer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 4px;
  padding: 6px;
}
.inbox-composer-foot ion-button {
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
  margin: 0;
}
.inbox-composer-foot__grow {
  flex: 1 1 auto;
}
.inbox-composer-foot__status {
  padding: 0 6px;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  white-space: nowrap;
}
.inbox-composer-foot__status[data-state='failed'] {
  color: var(--ep-danger-text);
}
.inbox-composer-foot__send {
  display: flex;
  align-items: center;
  gap: 4px;
}
.inbox-composer-foot .inbox-composer-foot__send-button {
  width: 52px;
  --border-radius: var(--ep-radius-pill);
}
/* In a narrow composer the draft's state takes its own line above the buttons. */
@container (max-width: 440px) {
  .inbox-composer-foot__status {
    order: -1;
    width: 100%;
    padding: 2px 8px 4px;
  }
}
</style>
