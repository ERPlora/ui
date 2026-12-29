<script setup lang="ts">
// The conversation of a customer with ERPlora's support, the same in the panel of erplora.com and in the Hub, or with a
// business, whose page gives the words that belong to support; read by the customer or by the team that answers. It only
// paints: the page gives the messages, oldest first, and sends what is written. It takes the height of what holds it:
// the conversation scrolls inside and the box stays at the bottom.
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';

import { EmptyState } from '../EmptyState';
import { InlineFeedback } from '../InlineFeedback';
import en from './locales/en.json';
import es from './locales/es.json';
import SupportChatComposer from './SupportChatComposer.vue';
import SupportChatMessage from './SupportChatMessage.vue';
import { dayLabel, threadDays } from './thread';
import type {
  SupportChatAssistant,
  SupportChatAttachment,
  SupportChatMessage as Message,
  SupportChatSend,
  SupportChatSide,
  SupportChatSubmitted,
  SupportChatWriting,
} from './types';
import { useThreadScroll } from './useThreadScroll';

const props = withDefaults(
  defineProps<{
    /** The messages, oldest first. */
    messages: readonly Message[];
    /** The first messages, or earlier ones, are on their way. */
    loading?: boolean;
    /** The last load failed; what was on screen stays. */
    failed?: boolean;
    /** There are messages before the first one. */
    hasMore?: boolean;
    /** The mailbox support reads, offered when the chat fails; '' offers none. */
    supportEmail?: string;
    /** The name of the conversation for a screen reader; by default, the one with ERPlora's support. */
    label?: string;
    /** The empty state's title; by default, support's. */
    emptyHeading?: string;
    /** The text under it; by default, support's, and '' shows none. */
    emptyMessage?: string;
    /** Who answers when a message does not carry the name of the person; by default, ERPlora's support. */
    agentName?: string;
    /** Who the customer is when a message does not carry their name; by default, «Customer». */
    customerName?: string;
    /** Who reads: the customer (by default), with their messages on the right, or the team that answers, with its own. */
    side?: SupportChatSide;
    /** The address the server gives an attachment at. */
    attachmentUrl: (attachment: SupportChatAttachment) => string;
    /** Sends a message: resolves once it is kept; a rejection, or `false` when the page held it back and said why
     *  itself (under a field of `fields`), leaves what was written in the box. */
    send: SupportChatSend;
    /** Whether a message may leave now; while not, what is written and attached waits in the box and the page says why
     *  in `fields`. */
    canSend?: boolean;
    /** The IANA zone whose clock tells the days and the hours of the messages, as the business's in the Hub; the
     *  device's without one. */
    timeZone?: string;
    /** What is written in the box and not sent, when the page keeps it so it outlives the box (one per conversation,
     *  given back when that conversation opens again); without it, the box keeps its own. */
    writing?: SupportChatWriting;
    /** The assistant writes in the box too: its button beside «Attach», and its mark on what it wrote. */
    assistant?: SupportChatAssistant;
  }>(),
  {
    loading: false,
    failed: false,
    hasMore: false,
    supportEmail: '',
    label: undefined,
    emptyHeading: undefined,
    emptyMessage: undefined,
    agentName: undefined,
    customerName: undefined,
    side: 'customer',
    canSend: true,
    timeZone: undefined,
    writing: undefined,
    assistant: undefined,
  },
);

const emit = defineEmits<{
  retry: [];
  loadMore: [];
  /** A picture or a file is pressed. A browser opens or downloads its link by itself; the installed app does neither, so
   *  there the page stops the click and saves the file. */
  openAttachment: [attachment: SupportChatAttachment, event: MouseEvent];
  /** «Write with the assistant» is pressed. */
  assist: [];
  /** «Undo» of what the assistant wrote. */
  undoAssistant: [];
}>();

const { t, locale } = useI18n({ useScope: 'local', messages: { en, es } });

const log = useTemplateRef<HTMLElement>('log');
const thread = useTemplateRef<HTMLElement>('thread');
const composer = useTemplateRef<InstanceType<typeof SupportChatComposer>>('composer');
const { stick } = useThreadScroll(log, thread, () => props.messages.map((message) => message.id));

const days = computed(() => {
  const now = new Date();
  const words = { locale: locale.value, today: t('supportChat.today'), yesterday: t('supportChat.yesterday'), timeZone: props.timeZone };
  return threadDays(props.messages, props.timeZone).map((day) => ({ ...day, label: dayLabel(day.date, now, words) }));
});

/** Sends what the box holds as its button does, for a page that asks for it. */
const submit = (): Promise<SupportChatSubmitted> => composer.value?.submit() ?? Promise.resolve({ sent: false, why: '' });

defineExpose({ submit });
</script>

<template>
  <section
    class="support-chat"
    data-testid="support-chat"
  >
    <div
      v-if="!messages.length && loading"
      class="support-chat__middle"
      role="status"
      data-testid="support-chat-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      <span>{{ t('supportChat.loading') }}</span>
    </div>
    <EmptyState
      v-else-if="!messages.length && !failed"
      class="support-chat__middle"
      icon="ion:chatbubbles-outline"
      data-testid="support-chat-empty"
      :heading="emptyHeading ?? t('supportChat.emptyHeading')"
      :message="emptyMessage ?? t('supportChat.emptyMessage')"
    />
    <div
      v-else
      ref="log"
      class="support-chat__log"
      role="log"
      aria-live="polite"
      tabindex="0"
      :aria-busy="loading"
      :aria-label="label ?? t('supportChat.label')"
    >
      <div
        ref="thread"
        class="support-chat__thread"
      >
        <InlineFeedback
          v-if="failed && !loading"
          tone="danger"
          role="alert"
          data-testid="support-chat-failed"
        >
          {{ t('supportChat.failed') }}
          <template v-if="supportEmail">
            {{ t('supportChat.byEmail', { email: supportEmail }) }}
          </template>
          <template #actions>
            <ion-button
              data-testid="support-chat-retry"
              @click="emit('retry')"
            >
              {{ t('supportChat.retry') }}
            </ion-button>
          </template>
        </InlineFeedback>
        <ion-button
          v-if="hasMore"
          class="support-chat__earlier"
          fill="clear"
          size="small"
          data-testid="support-chat-earlier"
          :disabled="loading"
          @click="emit('loadMore')"
        >
          {{ t('supportChat.earlier') }}
        </ion-button>
        <template
          v-for="day in days"
          :key="day.key"
        >
          <p
            class="support-chat__day"
            data-testid="support-chat-day"
          >
            {{ day.label }}
          </p>
          <SupportChatMessage
            v-for="item in day.items"
            :key="item.message.id"
            :class="{ 'support-chat__first': item.first }"
            :message="item.message"
            :first="item.first"
            :agent-name="agentName"
            :customer-name="customerName"
            :side="side"
            :time-zone="timeZone"
            :attachment-url="attachmentUrl"
            @open-attachment="(attachment, event) => emit('openAttachment', attachment, event)"
          />
        </template>
      </div>
    </div>
    <SupportChatComposer
      ref="composer"
      :send="send"
      :can-send="canSend"
      :support-email="supportEmail"
      :writing="writing"
      :assistant="assistant"
      @sent="stick"
      @assist="emit('assist')"
      @undo-assistant="emit('undoAssistant')"
    >
      <template #fields>
        <slot name="fields" />
      </template>
    </SupportChatComposer>
  </section>
</template>

<style scoped>
.support-chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.support-chat__middle {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 0;
  overflow-y: auto;
  color: var(--ep-text-muted, #646b78);
}
.support-chat__log {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.support-chat__log:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: -2px;
}
.support-chat__thread {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px 4px 12px;
}
.support-chat__earlier {
  align-self: center;
}
.support-chat__day {
  align-self: center;
  margin: 12px 0 4px;
  color: var(--ep-text-muted, #646b78);
  font-size: 0.8rem;
  font-weight: 600;
}
.support-chat__first {
  margin-top: 8px;
}
</style>
