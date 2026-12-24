<script setup lang="ts">
// One message of the conversation: the reader's own on the right, the other side's on the left with who it is. Its
// pictures and videos are shown in place, and any other file (or one that does not load) is a link with its name and size.
import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { openExternalLink } from '../../shell/open-external';
import { formatFileSize } from '../ImageUpload/files';
import { UserAvatar } from '../UserAvatar';
import { attachmentKind, type AttachmentKind } from './attachments';
import en from './locales/en.json';
import es from './locales/es.json';
import { textParts, timeLabel } from './thread';
import type { SupportChatAttachment, SupportChatMessage, SupportChatSide } from './types';

const props = withDefaults(
  defineProps<{
    message: SupportChatMessage;
    /** The first of a row of the same person: the one that shows who it is. */
    first: boolean;
    /** The address the server gives an attachment at. */
    attachmentUrl: (attachment: SupportChatAttachment) => string;
    /** Who answers when a message does not carry the name of the person. */
    agentName?: string;
    /** Who the customer is when a message does not carry their name. */
    customerName?: string;
    /** Who reads: the customer, or the team that answers. */
    side?: SupportChatSide;
    /** The IANA zone whose clock tells the hour; the device's without one. */
    timeZone?: string;
  }>(),
  { agentName: undefined, customerName: undefined, side: 'customer', timeZone: undefined },
);

const emit = defineEmits<{ openAttachment: [attachment: SupportChatAttachment, event: MouseEvent] }>();

const { t, locale } = useI18n({ useScope: 'local', messages: { en, es } });

const mine = computed(() => props.message.author === props.side);
// The customer reads their own messages as «You»; a team answers as several people, so each of its messages says who.
const you = computed(() => mine.value && props.side === 'customer');
const authorName = computed(() => {
  const named = props.message.author_name.trim();
  if (named) return named;
  return props.message.author === 'agent'
    ? (props.agentName ?? t('supportChat.agent'))
    : (props.customerName ?? t('supportChat.customer'));
});
const parts = computed(() => textParts(props.message.text));

/** The pictures and videos the browser could not load. */
const unloaded = reactive(new Set<string>());

function shownAs(attachment: SupportChatAttachment): AttachmentKind {
  return unloaded.has(attachment.id) ? 'file' : attachmentKind(attachment.content_type);
}
</script>

<template>
  <article
    class="support-chat-message"
    :class="{ 'support-chat-message--agent': !mine }"
    :data-author="message.author"
    data-testid="support-chat-message"
  >
    <div
      v-if="!mine"
      class="support-chat-message__avatar"
    >
      <UserAvatar
        v-if="first"
        :name="authorName"
        size="sm"
        decorative
      />
    </div>
    <div class="support-chat-message__bubble">
      <span
        v-if="first && !you"
        class="support-chat-message__author"
        data-testid="support-chat-author"
      >{{ authorName }}</span>
      <span
        v-else
        class="support-chat-message__reader"
      >{{ you ? t('supportChat.you') : authorName }}</span>
      <template
        v-for="attachment in message.attachments"
        :key="attachment.id"
      >
        <a
          v-if="shownAs(attachment) === 'image'"
          class="support-chat-message__image"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="support-chat-image"
          :href="attachmentUrl(attachment)"
          @click="emit('openAttachment', attachment, $event)"
        >
          <img
            loading="lazy"
            decoding="async"
            :src="attachmentUrl(attachment)"
            :alt="attachment.name"
            @error="unloaded.add(attachment.id)"
          >
        </a>
        <video
          v-else-if="shownAs(attachment) === 'video'"
          class="support-chat-message__video"
          controls
          playsinline
          preload="metadata"
          data-testid="support-chat-video"
          :src="attachmentUrl(attachment)"
          :aria-label="attachment.name"
          @error="unloaded.add(attachment.id)"
        />
        <a
          v-else
          class="support-chat-message__file"
          data-testid="support-chat-file"
          :href="attachmentUrl(attachment)"
          :download="attachment.name"
          @click="emit('openAttachment', attachment, $event)"
        >
          <HubIcon name="ion:document-outline" />
          <span class="support-chat-message__file-name">{{ attachment.name }}</span>
          <span class="support-chat-message__file-size">{{ formatFileSize(attachment.size, locale) }}</span>
        </a>
      </template>
      <p
        v-if="message.text"
        class="support-chat-message__text"
        data-testid="support-chat-text"
      >
        <template
          v-for="(part, index) in parts"
          :key="index"
        >
          <a
            v-if="part.href"
            target="_blank"
            rel="noopener noreferrer"
            :href="part.href"
            @click="openExternalLink(part.href, $event)"
          >{{ part.text }}</a>
          <template v-else>
            {{ part.text }}
          </template>
        </template>
      </p>
      <time
        class="support-chat-message__time"
        :datetime="message.created_at"
      >{{ timeLabel(message.created_at, locale, timeZone) }}</time>
    </div>
  </article>
</template>

<style scoped>
.support-chat-message {
  --bubble: var(--ep-primary-tint, #e0f2f9);
  --bubble-text: var(--ion-text-color, #1a1c20);
  --bubble-link: var(--ep-primary-text, #0b5f8a);
  /* The muted grey alone falls just under AA on the tints of some palettes; a touch of the text colour lifts it. */
  --bubble-muted: color-mix(in srgb, var(--ep-text-muted, #646b78) 85%, var(--bubble-text));
  /* It holds its text for the screen reader, which would otherwise lengthen the page. */
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 8px;
}
/* The other side's message, whoever reads: the agent's for the customer, the customer's for the team. */
.support-chat-message--agent {
  --bubble: var(--ion-color-step-100, #eceef1);
  justify-content: flex-start;
}
.support-chat-message__avatar {
  flex: none;
  width: 24px;
  padding-top: 4px;
}
.support-chat-message__bubble {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  max-width: min(38rem, 85%);
  padding: 8px 12px;
  border-radius: var(--ep-radius, 14px);
  background: var(--bubble);
  color: var(--bubble-text);
}
.support-chat-message__author {
  color: var(--bubble-muted);
  font-size: 0.8rem;
  font-weight: 600;
}
.support-chat-message__reader {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.support-chat-message__text {
  margin: 0;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.support-chat-message__text a {
  color: var(--bubble-link);
  text-decoration: underline;
}
.support-chat-message__image {
  display: block;
  line-height: 0;
}
.support-chat-message__image img,
.support-chat-message__video {
  display: block;
  align-self: flex-start;
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 18rem;
  border-radius: var(--ep-radius-sm, 10px);
}
.support-chat-message__file {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--ep-touch-min, 48px);
  color: var(--bubble-link);
  text-decoration: none;
}
.support-chat-message__file ion-icon {
  flex: none;
  font-size: 1.4rem;
}
.support-chat-message__file-name {
  min-width: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.support-chat-message__file-size {
  flex: none;
  color: var(--bubble-muted);
  font-size: 0.8rem;
}
.support-chat-message__time {
  align-self: flex-end;
  color: var(--bubble-muted);
  font-size: 0.75rem;
}
</style>
