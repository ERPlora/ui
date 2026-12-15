<script setup lang="ts">
// Where the customer writes to support: a text, files or both, sent in one go. What is written leaves the box only once
// the server has kept it; a refusal says why and leaves everything as it was, to send it again.
import { computed, onBeforeUnmount, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';

import { ApiError } from '../../sdk/errors';
import HubIcon from '../../shell/HubIcon.vue';
import { formatFileSize } from '../ImageUpload/files';
import { InlineFeedback } from '../InlineFeedback';
import { base64Of, MessageComposer, touchScreen } from '../MessageComposer';
import { attachmentKind, type AttachmentKind, MAX_BYTES, MAX_FILES, type Refusal, takeFiles } from './attachments';
import en from './locales/en.json';
import es from './locales/es.json';
import type { SupportChatDraft, SupportChatSend } from './types';

const props = defineProps<{
  send: SupportChatSend;
  canSend: boolean;
  /** The mailbox support reads, offered when a message cannot be sent; none, nothing is offered. */
  supportEmail: string;
}>();

const emit = defineEmits<{ sent: [] }>();

const { t, locale } = useI18n({ useScope: 'local', messages: { en, es } });

const MAX_TEXT = 10_000;

interface DraftFile {
  id: number;
  file: File;
  kind: AttachmentKind;
  /** The picture or the video before it goes; '' for any other file. */
  preview: string;
}

class UnreadableFile extends Error {}

const composer = useTemplateRef<InstanceType<typeof MessageComposer>>('composer');
const text = shallowRef('');
const files = shallowRef<DraftFile[]>([]);
const refusal = shallowRef<Refusal | null>(null);
const failure = shallowRef('');
const sending = shallowRef(false);
let lastId = 0;

const sendable = computed(() => props.canSend && (text.value.trim() !== '' || files.value.length > 0));
const limitText = computed(() => {
  if (!refusal.value) return '';
  const { key, name } = refusal.value;
  return t(`supportChat.${key}`, { name, count: MAX_FILES, size: formatFileSize(MAX_BYTES, locale.value) });
});

function attach(picked: File[]): void {
  const result = takeFiles(picked, files.value.map((held) => held.file));
  refusal.value = result.refusal;
  const added = result.taken.map((file): DraftFile => {
    const kind = attachmentKind(file.type);
    lastId += 1;
    return { id: lastId, file, kind, preview: kind === 'file' ? '' : URL.createObjectURL(file) };
  });
  files.value = [...files.value, ...added];
}

function letGo(held: readonly DraftFile[]): void {
  for (const { preview } of held) if (preview) URL.revokeObjectURL(preview);
}

function remove(gone: DraftFile): void {
  letGo([gone]);
  files.value = files.value.filter((held) => held !== gone);
  refusal.value = null;
  void composer.value?.focus();
}

onBeforeUnmount(() => letGo(files.value));

async function draft(): Promise<SupportChatDraft> {
  const attachments = await Promise.all(
    files.value.map(async ({ file }) => {
      const data = await base64Of(file).catch(() => {
        throw new UnreadableFile(t('supportChat.unreadable', { name: file.name }));
      });
      return { name: file.name, content_type: file.type || 'application/octet-stream', data };
    }),
  );
  return { text: text.value.trim(), attachments };
}

function failureText(reason: unknown): string {
  if (reason instanceof UnreadableFile) return reason.message;
  if (!(reason instanceof ApiError)) console.error('SupportChat: the message did not leave', reason);
  const why = reason instanceof ApiError ? reason.message : t('supportChat.sendFailed');
  if (!props.supportEmail || why.includes(props.supportEmail)) return why;
  return `${why} ${t('supportChat.byEmail', { email: props.supportEmail })}`;
}

async function submit(): Promise<void> {
  sending.value = true;
  refusal.value = null;
  failure.value = '';
  try {
    if ((await props.send(await draft())) === false) return;
    letGo(files.value);
    files.value = [];
    text.value = '';
    emit('sent');
    // On a touch screen the keyboard closed on sending, and Ionic would keep its room under the box while it has the cursor.
    if (!touchScreen()) void composer.value?.focus();
  } catch (reason) {
    failure.value = failureText(reason);
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <MessageComposer
    ref="composer"
    v-model="text"
    class="support-chat-composer"
    testid="support-chat"
    name="support-message"
    :label="t('supportChat.placeholder')"
    :maxlength="MAX_TEXT"
    :attach-label="t('supportChat.attach')"
    :send-label="sending ? t('supportChat.sending') : t('supportChat.send')"
    :can-send="sendable"
    :sending="sending"
    @send="submit"
    @files="attach"
  >
    <template #above>
      <slot name="fields" />
      <InlineFeedback
        v-if="failure"
        tone="danger"
        role="alert"
        data-testid="support-chat-send-failed"
      >
        {{ failure }}
      </InlineFeedback>
      <InlineFeedback
        v-if="limitText"
        tone="warning"
        role="alert"
        data-testid="support-chat-limit"
      >
        {{ limitText }}
      </InlineFeedback>
      <ul
        v-if="files.length"
        class="support-chat-composer__files"
      >
        <li
          v-for="held in files"
          :key="held.id"
          class="support-chat-composer__file"
          data-testid="support-chat-draft-file"
        >
          <span class="support-chat-composer__preview">
            <img
              v-if="held.kind === 'image'"
              alt=""
              :src="held.preview"
            >
            <video
              v-else-if="held.kind === 'video'"
              muted
              playsinline
              preload="metadata"
              aria-hidden="true"
              :src="held.preview"
            />
            <HubIcon
              v-else
              name="ion:document-outline"
            />
          </span>
          <span class="support-chat-composer__about">
            <span class="support-chat-composer__name">{{ held.file.name }}</span>
            <span class="support-chat-composer__size">{{ formatFileSize(held.file.size, locale) }}</span>
          </span>
          <button
            type="button"
            class="support-chat-composer__remove"
            data-testid="support-chat-draft-remove"
            :disabled="sending"
            :aria-label="t('supportChat.remove', { name: held.file.name })"
            :title="t('supportChat.remove', { name: held.file.name })"
            @click="remove(held)"
          >
            <HubIcon name="ion:close-outline" />
          </button>
        </li>
      </ul>
    </template>
  </MessageComposer>
</template>

<style scoped>
.support-chat-composer {
  flex: none;
  padding-top: 8px;
  border-top: 1px solid var(--ep-border, #e7e9ee);
}
/* Written one-handed, at a counter: every button takes a finger. */
.support-chat-composer :deep(.message-composer__attach),
.support-chat-composer :deep(.message-composer__send) {
  width: 44px;
  min-height: 44px;
  font-size: 1.4rem;
}
.support-chat-composer__files {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr));
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.support-chat-composer__file {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px;
  border: 1px solid var(--ep-border, #e7e9ee);
  border-radius: var(--ep-radius-sm, 10px);
}
.support-chat-composer__preview {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--ep-surface-muted, #f3f4f6);
  font-size: 1.4rem;
}
.support-chat-composer__preview img,
.support-chat-composer__preview video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.support-chat-composer__about {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  font-size: 0.8rem;
  line-height: 1.3;
}
.support-chat-composer__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.support-chat-composer__size {
  color: var(--ep-text-muted, #646b78);
}
.support-chat-composer__remove {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--ep-radius-sm, 10px);
  background: none;
  color: inherit;
  font-size: 1.25rem;
  cursor: pointer;
}
.support-chat-composer__remove:focus-visible {
  outline: 2px solid var(--ion-color-primary);
}
</style>
