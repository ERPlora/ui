<script setup lang="ts">
// Under the assistant's answer goes what the panel adds and the model never writes: «Go to …» for up to four screens it
// names and for the host's pages outside the app it links (`AssistantConfig.outsidePages`), «Download …» for each file a
// read handed (saved by the host, `AssistantConfig.saveFile`), the notices of what it said against what ran, a receipt
// of each action of the turn, what the open page's tools left (the panel's, in its slot) and a failure with its way out.
// A receipt says its action by the host's verb (`AssistantConfig.verbKey`) and where it
// happened by the host's screen (`placeKey`) or the app's menu name.
import { IonButton } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { openExternalLink } from '../../shell/open-external';
import { formatQuantity } from '../format/quantity';
import AssistantMarkdown from './AssistantMarkdown.vue';
import AssistantWriting from './AssistantWriting.vue';
import { assistantConfig, type PlanOffer, spentNoteKeyOf, verbKeyOf } from './config';
import { errorView } from './guide';
import type { Bubble, HandedFile } from './history';
import { linkPaths, namesAddress, parseMarkdown } from './markdown';

const MAX_GO = 4;

const props = defineProps<{
  bubble: Bubble;
  screenExists: (path: string) => boolean;
  nameOf: (path: string) => string | undefined;
  /** The menu's name of an app, in the screen's language; none for an app it does not list. */
  appNameOf: (app: string) => string | undefined;
  /** «Upgrade plan», which opens the plan's page on erplora.com, the host's line, or nothing (`planOfferOf`). */
  planOffer: PlanOffer;
  planUrl: string;
  /** The host takes reports of an answer (`AssistantConfig.report`). */
  canReport: boolean;
}>();
defineSlots<{
  /** What the panel adds under the receipts of an answer: what the open page's tools left. */
  default?: () => unknown;
}>();
const emit = defineEmits<{
  go: [path: string];
  retry: [];
  newConversation: [];
  signIn: [];
  report: [];
  openPlan: [event: Event];
}>();

const { t, locale } = useI18n({ useScope: 'global' });
const config = assistantConfig();

const goes = computed(() =>
  linkPaths(parseMarkdown(props.bubble.text))
    .filter((path) => props.screenExists(path) && props.nameOf(path))
    .slice(0, MAX_GO)
    .map((path) => ({ path, name: props.nameOf(path) as string })),
);

const outside = computed(() => (config.outsidePages?.() ?? []).filter(({ url }) => namesAddress(props.bubble.text, url)));

const handed = computed(() => (config.saveFile ? (props.bubble.handed ?? []) : []));
/** The file whose saving the host has not answered yet, by its place: asked twice, it would be saved twice. */
const saving = ref<number | null>(null);

async function download(file: HandedFile, index: number): Promise<void> {
  saving.value = index;
  try {
    await config.saveFile?.(file.filename, new Blob([file.content ?? ''], { type: file.content_type }), t);
  } finally {
    saving.value = null;
  }
}

const failure = computed(() => (props.bubble.error ? errorView(props.bubble.error, props.bubble.details ?? {}) : null));

const renews = computed(() => {
  const at = failure.value?.values?.resetsAt;
  if (typeof at !== 'string') return '';
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  const day = new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date);
  return t('assistant.renews', { date: day });
});

/** A sentence of the chat's catalogue, with its values when it has some: a number as the screen's language writes it. */
function said(view: { key: string; values?: Record<string, unknown> }): string {
  if (!view.values) return t(view.key);
  const { count } = view.values;
  const values = Object.entries(view.values).map(([name, value]) => [name, typeof value === 'number' ? formatQuantity(value, locale.value) : value]);
  // Written as text, `count` no longer chooses the plural, so the number is handed apart.
  return typeof count === 'number' ? t(view.key, Object.fromEntries(values), count) : t(view.key, Object.fromEntries(values));
}

/** What happened and, for a spent month, when it comes back: two sentences, one space between them. */
const failureText = computed(() =>
  failure.value ? [said(failure.value), renews.value].filter(Boolean).join(' ') : '',
);

type Receipt = NonNullable<Bubble['executed']>[number];

const receipts = computed(() =>
  (props.bubble.executed ?? []).map((row) => ({ outcome: row.outcome, text: receiptText(row) })),
);

/** A receipt; a failure says why when the server said it in the language the screen is in: read in another, the
 *  receipt is said whole in that one, without it. */
function receiptText(row: Receipt): string {
  const values = { action: t(verbKeyOf(config, row.name)), app: placeOf(row) };
  const reason = row.outcome === 'error' ? row.reason?.[locale.value.split(/[-_]/)[0].toLowerCase()] : undefined;
  return reason ? t('assistant.receipts.errorWhy', { ...values, reason }) : t(`assistant.receipts.${row.outcome}`, values);
}

/** Where an action happened, in the language the screen is in, never in the one of its turn: the platform by its
 *  screen, an app by its menu; one neither names (an app the menu does not list, a receipt kept from before it
 *  carried its screen), as the server named it then. */
function placeOf(row: { app: string; app_name?: string; screen?: string }): string {
  const key = config.placeKey?.(row.screen) ?? null;
  return key ? t(key) : props.appNameOf(row.app) || row.app_name || row.app;
}

const writing = computed(() => !props.bubble.done && props.bubble.text === '');
const silent = computed(() => props.bubble.done && !props.bubble.text && !props.bubble.error && !props.bubble.stopped);
const finished = computed(() => props.bubble.done && props.bubble.text !== '' && !writing.value);
</script>

<template>
  <div
    v-if="bubble.role === 'user'"
    class="assistant-row assistant-row--user"
  >
    <div
      class="assistant-bubble assistant-bubble--user"
      data-testid="assistant-bubble-user"
    >
      <span class="assistant-user-text">{{ bubble.text }}</span>
      <span
        v-for="file in bubble.files"
        :key="file"
        class="assistant-file-chip"
      >{{ file }}</span>
    </div>
  </div>
  <div
    v-else
    class="assistant-row"
    data-testid="assistant-answer"
  >
    <!-- A failure before any word has no bubble: its sentence is the answer. -->
    <div
      v-if="!(bubble.error && !bubble.text)"
      class="assistant-bubble"
      data-testid="assistant-bubble-assistant"
    >
      <AssistantWriting v-if="writing" />
      <AssistantMarkdown
        v-else-if="bubble.text"
        :text="bubble.text"
        :screen-exists="screenExists"
        :name-of="nameOf"
        @go="emit('go', $event)"
      />
      <p
        v-else-if="silent"
        class="assistant-muted"
      >
        {{ t('assistant.noAnswer') }}
      </p>
      <p
        v-if="bubble.stopped"
        class="assistant-muted"
      >
        {{ t('assistant.stopped') }}
      </p>
    </div>

    <div
      v-if="goes.length || outside.length"
      class="assistant-goes"
    >
      <ion-button
        v-for="go in goes"
        :key="go.path"
        size="small"
        fill="outline"
        data-testid="assistant-go"
        @click="emit('go', go.path)"
      >
        {{ t('assistant.goTo', { name: go.name }) }}
      </ion-button>
      <ion-button
        v-for="page in outside"
        :key="page.url"
        size="small"
        fill="outline"
        :href="page.url"
        target="_blank"
        rel="noopener"
        data-testid="assistant-go-outside"
        @click="openExternalLink(page.url, $event)"
      >
        {{ t('assistant.goTo', { name: t(page.nameKey) }) }}
      </ion-button>
    </div>

    <div
      v-if="handed.length"
      class="assistant-files"
      data-testid="assistant-files"
    >
      <template
        v-for="(file, index) in handed"
        :key="index"
      >
        <ion-button
          v-if="file.content !== undefined"
          size="small"
          fill="outline"
          data-testid="assistant-file"
          :disabled="saving === index"
          :aria-label="t('assistant.handedFile.download', { name: file.filename })"
          :title="t('assistant.handedFile.download', { name: file.filename })"
          @click="download(file, index)"
        >
          <HubIcon
            slot="start"
            name="ion:download-outline"
          />
          {{ file.filename }}
        </ion-button>
        <p
          v-else
          class="assistant-muted"
          data-testid="assistant-file-gone"
        >
          {{ t('assistant.handedFile.gone', { name: file.filename }) }}
        </p>
      </template>
    </div>

    <ul
      v-if="receipts.length"
      class="assistant-receipts"
    >
      <li
        v-for="(receipt, index) in receipts"
        :key="index"
        :class="`assistant-receipt--${receipt.outcome}`"
        data-testid="assistant-receipt"
      >
        <HubIcon :name="receipt.outcome === 'ok' ? 'ion:checkmark-circle-outline' : 'ion:close-circle-outline'" />
        {{ receipt.text }}
      </li>
    </ul>
    <slot />

    <p
      v-if="bubble.blocked"
      class="assistant-notice"
      data-testid="assistant-not-from-chat"
    >
      <HubIcon name="ion:warning-outline" />
      <span>{{ t('assistant.card.notFromChat') }}</span>
    </p>
    <p
      v-for="notice in bubble.notices"
      :key="notice"
      class="assistant-notice"
      role="status"
      :data-testid="`assistant-notice-${notice}`"
    >
      <HubIcon name="ion:warning-outline" />
      <span>{{ t(`assistant.notices.${notice}`) }}</span>
    </p>

    <div
      v-if="failure"
      class="assistant-failure"
      role="alert"
      data-testid="assistant-failure"
    >
      <p>
        <HubIcon name="ion:alert-circle-outline" />
        <span>{{ failureText }}</span>
      </p>
      <ion-button
        v-if="failure.recovery === 'retry'"
        size="small"
        fill="outline"
        data-testid="assistant-retry"
        @click="emit('retry')"
      >
        <HubIcon
          slot="start"
          name="ion:refresh-outline"
        />
        {{ t('assistant.retry') }}
      </ion-button>
      <ion-button
        v-else-if="failure.recovery === 'new'"
        size="small"
        fill="outline"
        data-testid="assistant-failure-new"
        @click="emit('newConversation')"
      >
        {{ t('assistant.newConversation') }}
      </ion-button>
      <ion-button
        v-else-if="failure.recovery === 'signin'"
        size="small"
        fill="outline"
        data-testid="assistant-sign-in"
        @click="emit('signIn')"
      >
        {{ t('assistant.signIn') }}
      </ion-button>
      <template v-else-if="failure.recovery === 'upgrade'">
        <!-- A plain link, as the menu's «Upgrade plan» (UpgradePlanLink): erplora.com's plan page, in a new tab. -->
        <a
          v-if="planOffer === 'link'"
          class="assistant-upgrade"
          :href="planUrl"
          target="_blank"
          rel="noopener"
          data-testid="assistant-upgrade"
          @click="emit('openPlan', $event)"
        >
          <HubIcon name="ion:sparkles-outline" />
          {{ t('assistant.upgrade') }}
        </a>
        <p
          v-else-if="planOffer === 'note'"
          class="assistant-muted"
          data-testid="assistant-spent-note"
        >
          {{ t(spentNoteKeyOf(config)) }}
        </p>
      </template>
    </div>

    <div
      v-if="finished && canReport"
      class="assistant-actions"
    >
      <ion-button
        size="small"
        fill="clear"
        color="medium"
        data-testid="assistant-report"
        @click="emit('report')"
      >
        <HubIcon
          slot="start"
          name="ion:chatbubbles-outline"
        />
        {{ t('assistant.report.action') }}
      </ion-button>
    </div>
  </div>
</template>

<style scoped>
.assistant-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 14px;
}
.assistant-row--user {
  align-items: flex-end;
}
.assistant-bubble {
  max-width: 100%;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--ion-color-light, #f4f5f8);
  color: var(--ion-text-color, #111);
}
.assistant-bubble--user {
  max-width: 85%;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast, #fff);
}
.assistant-user-text {
  white-space: pre-wrap;
}
.assistant-file-chip {
  display: block;
  margin-top: 6px;
  padding: 2px 8px;
  border-radius: 10px;
  background: rgb(255 255 255 / 0.2);
  font-size: 0.85em;
}
.assistant-muted {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 0.9em;
}
.assistant-goes,
.assistant-files,
.assistant-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.assistant-receipts {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.88em;
}
.assistant-receipts li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}
/* The text in the readable grey (WCAG AA on white); the colour says it in the icon only. */
.assistant-receipts li {
  color: var(--ion-color-medium-shade, #5f6368);
}
.assistant-receipt--ok :deep(ion-icon) {
  color: var(--ion-color-success-shade, #2b8a3e);
}
.assistant-receipt--cancelled,
.assistant-receipt--error,
.assistant-receipt--refused {
  color: var(--ion-color-medium-shade, #666);
}
.assistant-notice,
.assistant-failure p {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  font-size: 0.88em;
}
.assistant-notice {
  color: var(--ion-color-medium-shade, #5f6368);
}
/* An icon keeps its size and stays on the first line, however many lines its text takes. */
.assistant-receipts :deep(ion-icon),
.assistant-notice :deep(ion-icon) {
  flex: none;
  margin-top: 2px;
}
.assistant-notice :deep(ion-icon) {
  color: var(--ep-warning-text);
}
.assistant-upgrade {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast, #fff);
  font-size: 0.9em;
  font-weight: 600;
  text-decoration: none;
}
.assistant-failure {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  color: var(--ion-color-danger-shade, #c0392b);
}
</style>
