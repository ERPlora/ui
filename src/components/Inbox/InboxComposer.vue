<script setup lang="ts">
import { IonButton, IonTextarea } from '@ionic/vue';
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { vNativeAria } from '../../shell/native-aria';
import InlineFeedback from '../InlineFeedback/InlineFeedback.vue';
import InboxComposerBar from './InboxComposerBar.vue';
import InboxComposerFoot from './InboxComposerFoot.vue';
import InboxComposerMode from './InboxComposerMode.vue';
import InboxNoteForm from './InboxNoteForm.vue';
import en from './locales/en.json';
import es from './locales/es.json';
import type { InboxComposerMode as Mode, InboxDraftState } from './types';

const props = withDefaults(
  defineProps<{
    /** The ways of writing; the first is the one the folded line opens, the others sit beside it as icons. */
    modes: readonly Mode[];
    /** The folded line, «Write a reply…» by default. */
    invite?: string;
    /** The text's placeholder, «Write your reply» by default. */
    placeholder?: string;
    rows?: number;
    maxlength?: number;
    attachable?: boolean;
    /** The file types offered (`<input type="file" accept>`); any by default. */
    accept?: string;
    /** «Write with the assistant» in the bar. */
    assistant?: boolean;
    draftState?: InboxDraftState;
    /** When the draft was last saved, as the page writes it on the business's clock. */
    savedTime?: string;
    /** It can be sent; with words written, unless the page says otherwise (recipients, files). */
    canSend?: boolean;
    /** The message is on its way: what is written stays, locked, until it arrives or fails. */
    sending?: boolean;
    /** The reply cannot be written or sent (another person holds the draft, or the channel cannot send now): it is
     *  read, locked; the way still changes, so an internal note can be left. */
    disabled?: boolean;
    /** Why the last send failed: said with «Retry», and the text stays. */
    error?: string;
    /** The text is the assistant's: marked, with «Undo». */
    assistantDraft?: boolean;
    /** The part of the text the assistant just changed (`start`, `end`): marked over the text for a moment. */
    changed?: { start: number; end: number } | null;
    /** The internal note is being saved. */
    notePending?: boolean;
    /** Why the internal note was not added, under its box. */
    noteError?: string;
    /** Prefix of the parts' test ids: `-invite`, `-shortcut-<mode>`, `-mode`, `-text`, `-error`, `-retry`… */
    testid?: string;
  }>(),
  {
    invite: undefined,
    placeholder: undefined,
    rows: 3,
    maxlength: undefined,
    attachable: false,
    accept: undefined,
    assistant: false,
    draftState: undefined,
    savedTime: '',
    canSend: undefined,
    sending: false,
    disabled: false,
    error: '',
    assistantDraft: false,
    changed: null,
    notePending: false,
    noteError: undefined,
    testid: undefined,
  },
);

const text = defineModel<string>({ required: true });
const open = defineModel<boolean>('open', { default: false });
const mode = defineModel<string>('mode', { required: true });
/** The internal note being written; the page empties it once the note is saved. */
const note = defineModel<string>('note', { default: '' });

const emit = defineEmits<{
  send: [];
  discard: [];
  assist: [];
  files: [files: File[]];
  'undo-assistant': [];
  /** The internal note to add, without its surrounding blanks. */
  'add-note': [text: string];
}>();

defineSlots<{
  /** Over everything, folded or open: whose draft it is, who is writing, a notice of the channel. */
  banner?: () => unknown;
  /** The channel's own fields over the text: From, To, Cc, Subject… */
  fields?: () => unknown;
  /** The files that go with the message. */
  files?: () => unknown;
  /** The quoted text, folded behind «…». */
  quote?: () => unknown;
  /** The channel's own buttons in the bar, before «Discard». */
  tools?: () => unknown;
  /** «Send later», right before «Send»; `sendable` says whether the message can go now. */
  later?: (props: { sendable: boolean }) => unknown;
}>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);
const active = computed(() => props.modes.find((each) => each.value === mode.value) ?? props.modes[0]);
const locked = computed(() => props.disabled || props.sending);
const marked = computed(() => {
  const range = props.changed;
  if (!range || locked.value || range.end > text.value.length || range.start >= range.end) return null;
  const all = text.value;
  return { before: all.slice(0, range.start), part: all.slice(range.start, range.end), after: all.slice(range.end) };
});
const sendable = computed(() => !locked.value && (props.canSend ?? text.value.trim() !== ''));
const quoteOpen = ref(false);
const quoteLabel = computed(() => t(quoteOpen.value ? 'inbox.composer.hideQuote' : 'inbox.composer.showQuote'));
type Field = HTMLElement & { setFocus?: () => Promise<void> };
const box = useTemplateRef<{ $el: Field }>('box');
const noteArea = useTemplateRef<HTMLElement>('noteArea');

// The button tapped goes away as the composer opens: the cursor moves to where one writes, the text or the note.
async function openIn(value: string): Promise<void> {
  mode.value = value;
  open.value = true;
  await nextTick();
  const field = active.value.note ? noteArea.value?.querySelector<Field>('ion-textarea, textarea') : box.value?.$el;
  await (field?.setFocus ? field.setFocus() : field?.focus());
}

function send(): void {
  if (sendable.value) emit('send');
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  send();
}
</script>

<template>
  <div
    v-if="!open"
    class="inbox-composer-folded"
    :data-testid="testid"
  >
    <slot name="banner" />
    <InboxComposerBar
      :modes="modes"
      :invite="invite ?? t('inbox.composer.invite')"
      :testid="testid"
      @open="openIn"
    />
  </div>
  <section
    v-else
    class="inbox-composer"
    role="group"
    :aria-label="active.label"
    :data-testid="testid"
  >
    <div
      v-if="$slots.banner"
      class="inbox-composer__banner"
    >
      <slot name="banner" />
    </div>
    <div
      v-if="modes.length > 1"
      class="inbox-composer__top"
    >
      <InboxComposerMode
        v-model:mode="mode"
        :modes="modes"
        :disabled="sending"
        :testid="testid"
      />
    </div>
    <div
      v-if="active.note"
      ref="noteArea"
      class="inbox-composer__note"
    >
      <InboxNoteForm
        v-model="note"
        cancelable
        :pending="notePending"
        :error="noteError"
        :testid="testid"
        @submit="emit('add-note', $event)"
        @cancel="open = false"
      />
    </div>
    <template v-else>
      <div
        v-if="$slots.fields"
        class="inbox-composer__fields"
      >
        <slot name="fields" />
      </div>
      <div class="inbox-composer__text">
        <ion-textarea
          ref="box"
          :value="text"
          :placeholder="placeholder ?? t('inbox.composer.placeholder')"
          :aria-label="active.label"
          :auto-grow="true"
          :rows="rows"
          :maxlength="maxlength"
          :readonly="locked"
          :data-testid="part('text')"
          @ion-input="text = String($event.detail.value ?? '')"
          @keydown="onKeydown"
        />
        <div
          v-if="marked"
          :key="`${changed?.start}-${changed?.end}-${text.length}`"
          class="inbox-composer__changed"
          aria-hidden="true"
          :data-testid="part('changed')"
        >
          <span>{{ marked.before }}</span><mark>{{ marked.part }}</mark><span>{{ marked.after }}</span>
        </div>
      </div>
      <div
        v-if="assistantDraft"
        class="inbox-composer__assistant"
        :data-testid="part('assistant-draft')"
      >
        <HubIcon name="ion:sparkles-outline" />
        <span class="inbox-composer__grow">{{ t('inbox.composer.assistantDraft') }}</span>
        <ion-button
          fill="clear"
          size="small"
          :disabled="locked"
          :data-testid="part('undo-assistant')"
          @click="emit('undo-assistant')"
        >
          {{ t('inbox.composer.undo') }}
        </ion-button>
      </div>
      <div
        v-if="$slots.quote"
        class="inbox-composer__quote"
      >
        <ion-button
          v-native-aria="{ 'aria-expanded': String(quoteOpen) }"
          fill="clear"
          color="medium"
          size="small"
          :aria-label="quoteLabel"
          :title="quoteLabel"
          :data-testid="part('quote-toggle')"
          @click="quoteOpen = !quoteOpen"
        >
          <HubIcon
            slot="icon-only"
            name="ion:ellipsis-horizontal"
          />
        </ion-button>
        <slot
          v-if="quoteOpen"
          name="quote"
        />
      </div>
      <div
        v-if="$slots.files"
        class="inbox-composer__files"
      >
        <slot name="files" />
      </div>
      <div
        v-if="error"
        class="inbox-composer__notice"
      >
        <InlineFeedback
          tone="danger"
          role="alert"
          :heading="t('inbox.composer.sendFailed')"
          :data-testid="part('error')"
        >
          {{ error }}
          <template #actions>
            <ion-button
              fill="outline"
              size="small"
              :disabled="!sendable"
              :data-testid="part('retry')"
              @click="send"
            >
              {{ t('inbox.composer.retry') }}
            </ion-button>
          </template>
        </InlineFeedback>
      </div>
      <InboxComposerFoot
        :attachable="attachable"
        :accept="accept"
        :assistant="assistant"
        :draft-state="draftState"
        :saved-time="savedTime"
        :sendable="sendable"
        :sending="sending"
        :disabled="disabled"
        :testid="testid"
        @files="emit('files', $event)"
        @assist="emit('assist')"
        @discard="emit('discard')"
        @send="send"
      >
        <template
          v-if="$slots.tools"
          #tools
        >
          <slot name="tools" />
        </template>
        <template
          v-if="$slots.later"
          #later
        >
          <slot
            name="later"
            :sendable="sendable"
          />
        </template>
      </InboxComposerFoot>
    </template>
  </section>
</template>

<style scoped>
.inbox-composer-folded {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
.inbox-composer {
  display: flex;
  flex-direction: column;
  border: 1px solid color-mix(in srgb, var(--ion-color-primary) 35%, var(--ep-border));
  border-radius: var(--ep-radius-lg);
  background: var(--ion-card-background);
  box-shadow: var(--ep-shadow-sm);
  container-type: inline-size;
}
.inbox-composer > * + * {
  border-top: 1px solid var(--ep-border);
}
.inbox-composer > .inbox-composer__quote,
.inbox-composer > .inbox-composer__assistant {
  border-top: 0;
}
.inbox-composer__banner {
  padding: 6px 6px 0;
}
.inbox-composer__banner + * {
  border-top: 0;
}
.inbox-composer__top {
  display: flex;
  align-items: center;
  padding: 4px 6px;
}
.inbox-composer__note {
  padding: 10px 14px;
}
.inbox-composer__text {
  position: relative;
  padding: 4px 10px 6px 14px;
}
/* What the assistant just changed, painted over the text in the type Ionic gives its textarea (its font, and its line
   height, which is the browser's own), above the textarea, and fading away to leave the text. */
.inbox-composer__changed {
  position: absolute;
  z-index: 3;
  inset: 4px 10px auto 14px;
  padding-top: 10px;
  background: var(--ion-card-background);
  color: var(--ion-text-color);
  font-family: var(--ion-font-family, inherit);
  font-size: 0.9375rem;
  line-height: normal;
  white-space: pre-wrap;
  word-break: break-word;
  pointer-events: none;
  animation: inbox-composer-changed 0.6s ease 4s forwards;
}
.inbox-composer__changed mark {
  border-radius: 3px;
  background: color-mix(in srgb, var(--ion-color-warning) 38%, transparent);
  color: inherit;
}
@keyframes inbox-composer-changed {
  to {
    opacity: 0;
    visibility: hidden;
  }
}
.inbox-composer__text ion-textarea {
  --padding-start: 0;
  --padding-top: 10px;
  font-size: 0.9375rem;
  line-height: 1.55;
}
.inbox-composer__text ion-textarea[readonly] {
  opacity: 0.78;
}
.inbox-composer__assistant {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  padding: 4px 6px 4px 14px;
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 0.8125rem;
  font-weight: 650;
}
.inbox-composer__grow {
  flex: 1;
}
.inbox-composer__quote {
  padding: 0 8px 4px;
}
.inbox-composer__quote ion-button,
.inbox-composer__assistant ion-button {
  min-height: var(--ep-touch-min);
  margin: 0;
}
.inbox-composer__files {
  padding: 8px 14px;
}
.inbox-composer__notice {
  padding: 8px 10px;
}
</style>
