<script setup lang="ts">
// The row a message is written in: attach, the box, which grows with the text, and send. It keeps no message and sends
// nothing: the chat that uses it holds the text and the files. Enter sends on a keyboard; Shift+Enter, and Enter on a
// touch screen, are a new line.
import { IonButton, IonSpinner, IonTextarea } from '@ionic/vue';
import { nextTick, useTemplateRef } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import { enterSends } from './input';

const props = withDefaults(
  defineProps<{
    /** Prefix of the `data-testid` hooks: `<testid>-input`, `-attach`, `-attach-input`, `-send`. */
    testid: string;
    /** The box's name in the page. */
    name: string;
    /** The box's placeholder and accessible name. */
    label: string;
    maxlength: number;
    attachLabel: string;
    sendLabel: string;
    canSend: boolean;
    /** The message is on its way: what is written stays, locked, until it arrives or fails. */
    sending?: boolean;
    attachDisabled?: boolean;
    /** The file types offered (`<input type="file" accept>` syntax); any by default. */
    accept?: string;
    attachIcon?: string;
    sendIcon?: string;
  }>(),
  { sending: false, attachDisabled: false, accept: undefined, attachIcon: 'ion:attach-outline', sendIcon: 'ion:send' },
);

const text = defineModel<string>({ required: true });

const emit = defineEmits<{ send: []; files: [files: File[]] }>();

defineSlots<{
  /** Over the row: the notices and the files that go with the message. */
  above?: () => unknown;
  /** Beside «Attach». */
  tools?: () => unknown;
  /** Another button in the place of «Send». */
  send?: () => unknown;
}>();

const picker = useTemplateRef<HTMLInputElement>('picker');
const box = useTemplateRef<{ $el: HTMLElement & { setFocus?: () => Promise<void> } }>('box');

function send(): void {
  if (props.canSend && !props.sending) emit('send');
}

function onInput(event: CustomEvent<{ value?: string | null }>): void {
  text.value = event.detail.value ?? '';
}

function onKeydown(event: KeyboardEvent): void {
  if (!enterSends(event)) return;
  event.preventDefault();
  send();
}

function onPicked(event: Event): void {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  // Ready for the next choice, the same file included.
  input.value = '';
  if (files.length) emit('files', files);
}

/** Once the box shows the text it was given: Ionic copies it as it is when it takes the cursor on a touch screen. */
async function focus(): Promise<void> {
  await nextTick();
  await box.value?.$el.setFocus?.();
}

defineExpose({ focus });
</script>

<template>
  <div class="message-composer">
    <slot name="above" />
    <div class="message-composer__row">
      <input
        ref="picker"
        type="file"
        hidden
        multiple
        tabindex="-1"
        aria-hidden="true"
        :accept="accept"
        :data-testid="`${testid}-attach-input`"
        @change="onPicked"
      >
      <ion-button
        fill="clear"
        size="small"
        color="medium"
        class="message-composer__attach"
        :data-testid="`${testid}-attach`"
        :disabled="attachDisabled || sending"
        :aria-label="attachLabel"
        :title="attachLabel"
        @click="picker?.click()"
      >
        <HubIcon
          slot="icon-only"
          :name="attachIcon"
        />
      </ion-button>
      <slot name="tools" />
      <ion-textarea
        ref="box"
        class="message-composer__box"
        :name="name"
        :data-testid="`${testid}-input`"
        :value="text"
        :placeholder="label"
        :aria-label="label"
        :auto-grow="true"
        :rows="1"
        :maxlength="maxlength"
        :readonly="sending"
        enterkeyhint="enter"
        @ion-input="onInput"
        @keydown="onKeydown"
      />
      <slot name="send">
        <ion-button
          class="message-composer__send"
          :data-testid="`${testid}-send`"
          :disabled="!canSend || sending"
          :aria-label="sendLabel"
          :title="sendLabel"
          @click="send"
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
            :name="sendIcon"
          />
        </ion-button>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.message-composer {
  display: grid;
  gap: 6px;
}
.message-composer__row {
  display: flex;
  align-items: flex-end;
  gap: 2px;
}
.message-composer__attach {
  flex: none;
  margin: 0;
  --padding-start: 6px;
  --padding-end: 6px;
}
.message-composer__box {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0 4px;
  --background: var(--ion-color-light, #f4f5f8);
  --padding-start: 12px;
  --padding-end: 12px;
  --padding-top: 10px;
  --padding-bottom: 10px;
  --border-radius: 10px;
  border-radius: 10px;
  max-height: 160px;
  overflow-y: auto;
}
/* A placeholder longer than the box stays on its one line, cut at its end: the box has no room for a second one. */
.message-composer__box :deep(textarea:placeholder-shown),
.message-composer__box :deep(textarea::placeholder) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.message-composer__send {
  flex: none;
  margin: 0;
  min-height: 42px;
  --border-radius: 10px;
}
</style>
