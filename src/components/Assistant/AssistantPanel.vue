<script setup lang="ts">
// Mounted once beside the shell's pane while a person is signed in, as the host configured the chat
// (`configureAssistant`). From 768 px it docks on the right and pushes the screen, which keeps working; on a phone it
// covers the screen over a veil. The device remembers whether it is open, but it shows only on the screens with the
// shell's bar, where its button is: a screen with its own frame (an entry, a PIN) never has it over it. The card of a
// write and the report dialog show over everything, even with the panel closed.
import { IonButton } from '@ionic/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

import { useLiveClient } from '../../sdk/live-client';
import HubIcon from '../../shell/HubIcon.vue';
import { NOT_FOUND_ROUTE } from '../../shell/router';
import { useSession } from '../../shell/session';
import { useChromeVisible } from '../../shell/shell-config';
import { useSurface } from '../../shell/surface';
import { focusedElement } from '../focus';
import { formatQuantity } from '../format/quantity';
import AssistantComposer from './AssistantComposer.vue';
import AssistantConfirm from './AssistantConfirm.vue';
import AssistantEmpty from './AssistantEmpty.vue';
import AssistantMessage from './AssistantMessage.vue';
import AssistantModeSwitch from './AssistantModeSwitch.vue';
import AssistantPageContext from './AssistantPageContext.vue';
import AssistantPageReceipt from './AssistantPageReceipt.vue';
import AssistantReport from './AssistantReport.vue';
import { assistantConfig, planOfferOf, spentNoteKeyOf } from './config';
import { screenLabel, usageNote } from './guide';
import type { Bubble } from './history';
import { MODE_ICONS } from './icons';
import { useAssistant } from './state';
import { useAssistantMode } from './useAssistantMode';
import { openPageContext } from './useAssistantPageContext';

defineSlots<{
  /** The host's empty conversation: `setup` when the panel was opened for the setup; `ask` sends a question. */
  empty?: (scope: { setup: boolean; ask: (text: string, options?: { setup?: boolean }) => void }) => unknown;
}>();

const DOCKED_CLASS = 'assistant-docked';
const WIDE = '(min-width: 768px)';

const { t, locale } = useI18n({ useScope: 'global' });
const config = assistantConfig();
const client = useLiveClient();
const session = useSession();
const { isWeb } = useSurface();
const router = useRouter();
const assistant = useAssistant();
const state = assistant.state;
const { mode, available: choosesMode, choose } = useAssistantMode();
const onBar = useChromeVisible();
const shown = computed(() => state.open && onBar.value);

const panel = useTemplateRef<HTMLElement>('panel');
const thread = useTemplateRef<HTMLElement>('thread');
const reporting = shallowRef<Bubble | null>(null);

watch(
  () => session.user.value?.id,
  (id) => {
    if (id) assistant.forUser(id);
  },
  { immediate: true },
);

function screenExists(path: string): boolean {
  try {
    return router.resolve(path).name !== NOT_FOUND_ROUTE.name;
  } catch {
    return false;
  }
}
assistant.setScreenCheck(screenExists);

const nameOf = (path: string) => screenLabel(path, session.menu.value, t, config.screenKey);
const appNameOf = (app: string) => session.menu.value.find((section) => section.id === app)?.label;

const planUrl = config.planUrl?.() ?? '';
const openPlan = (event: Event) => config.openPlan?.(client, event);
// The plan is upgraded only on the web, where it is sold, and only by whoever the host says.
const planOffer = computed(() => planOfferOf(config.canUpgrade?.(session) ?? false, isWeb.value, planUrl));
const canReport = config.report !== undefined;

function media(query: string): MediaQueryList | undefined {
  try {
    return globalThis.matchMedia?.(query);
  } catch {
    return undefined;
  }
}

const wideQuery = media(WIDE);
const wide = ref(wideQuery?.matches ?? true);
const onWide = (event: MediaQueryListEvent) => {
  wide.value = event.matches;
};
wideQuery?.addEventListener?.('change', onWide);

const docked = computed(() => shown.value && wide.value);
watch(docked, (on) => document.documentElement.classList.toggle(DOCKED_CLASS, on), { immediate: true });

const offline = ref(globalThis.navigator?.onLine === false);
const onConnection = () => {
  offline.value = globalThis.navigator?.onLine === false;
};
onMounted(() => {
  window.addEventListener('online', onConnection);
  window.addEventListener('offline', onConnection);
  document.addEventListener('keydown', onKeydown);
});

async function readUsage(): Promise<void> {
  if (!config.usage) {
    state.usage = null;
    return;
  }
  try {
    state.usage = await config.usage(client);
  } catch (error) {
    // Never a number made up: without an answer the panel says nothing of the allowance.
    console.warn('assistant: the allowance could not be read', error);
    state.usage = null;
  }
}

const note = computed(() => usageNote(state.usage ?? undefined));
const renews = computed(() => {
  const at = note.value?.resetsAt;
  if (!at) return '';
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  return t('assistant.renews', {
    date: new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date),
  });
});
const count = (value: number) => formatQuantity(value, locale.value);
const usageText = computed(() =>
  note.value
    ? [
        note.value.left > 0
          ? // The third argument picks the singular or the plural of the sentence by what is left.
            t('assistant.usage', { left: count(note.value.left), limit: count(note.value.limit) }, note.value.left)
          : t('assistant.usageSpent', { limit: count(note.value.limit) }),
        renews.value,
      ]
        .filter(Boolean)
        .join(' ')
    : '',
);
const noPlan = computed(() => state.usage !== null && state.usage.limit <= 0 && !state.usage.demo);

function close(): void {
  assistant.setOpen(false);
}

/** What had the focus when it opened (the topbar's button): it gets it back on closing, as from a dialog. */
let returnFocusTo: HTMLElement | null = null;

/** Closing with the focus in the panel (or lost on the page) gives it back to what opened it; a person working
 *  beside the docked panel keeps it where it is. Runs before the panel empties, while its focus is still in it. */
function giveFocusBack(): void {
  const target = returnFocusTo;
  returnFocusTo = null;
  const active = document.activeElement;
  const inPanel = active === null || active === document.body || (panel.value?.contains(active) ?? false);
  if (inPanel && target?.isConnected) target.focus();
}

watch(
  shown,
  (open) => {
    if (!open) {
      giveFocusBack();
      return;
    }
    returnFocusTo = focusedElement();
    void readUsage();
    // With a keyboard and a mouse the cursor waits in the box; on a touch screen it does not, or the keyboard would
    // cover half of it. The panel is visible from the moment it opens (its style), so the box can take it now.
    void nextTick(() => {
      scrollDown();
      if (!media('(pointer: coarse)')?.matches) {
        const box = panel.value?.querySelector<HTMLElement & { setFocus?: () => Promise<void> }>('ion-textarea');
        void box?.setFocus?.();
      }
    });
  },
  { immediate: true },
);

/** The overlays Ionic closes with Escape itself (the card, the report, a menu). */
const OVERLAYS = 'ion-modal, ion-popover, ion-alert, ion-action-sheet, ion-loading, ion-picker-legacy';

/** Whether one of them is open: Ionic marks a closed one `overlay-hidden`, and keeps it so until it has gone. */
function overlayOpen(): boolean {
  return [...document.querySelectorAll(OVERLAYS)].some((overlay) => !overlay.classList.contains('overlay-hidden'));
}

/** Escape closes the panel wherever the focus is, but only the top layer: never while a menu or a dialog is open. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || !shown.value || overlayOpen()) return;
  event.preventDefault();
  close();
}

function scrollDown(): void {
  const element = thread.value;
  if (element) element.scrollTop = element.scrollHeight;
}

watch(
  () => {
    const last = state.thread.bubbles.at(-1);
    return `${state.thread.bubbles.length}:${last?.text.length ?? 0}:${last?.done ?? true}`;
  },
  () => void nextTick(scrollDown),
);

function ask(text: string, options: { setup?: boolean } = {}): void {
  void assistant.ask(text, options);
}

function go(path: string): void {
  void router.push(path);
  close();
}

/** A link of a page's receipt: its screen opens beside the docked panel; on a phone, the panel gives way to it. */
function openFromReceipt(path: string): void {
  void router.push(path);
  if (!wide.value) close();
}

const pageContext = computed(openPageContext);

/** On a phone, the action that shows what the last answer wrote on the page: the bubble it goes under and its words. */
const seeOnPage = computed(() => {
  const last = state.thread.bubbles.at(-1);
  return !wide.value && last?.done && last.seeOnPage ? { id: last.id, key: last.seeOnPage } : null;
});

function signIn(): void {
  // The session ended: the page again goes through the way in, to the login.
  window.location.reload();
}

onBeforeUnmount(() => {
  wideQuery?.removeEventListener?.('change', onWide);
  window.removeEventListener('online', onConnection);
  window.removeEventListener('offline', onConnection);
  document.removeEventListener('keydown', onKeydown);
  document.documentElement.classList.remove(DOCKED_CLASS);
});
</script>

<template>
  <div
    v-if="shown && !wide"
    class="assistant-veil"
    data-testid="assistant-veil"
    aria-hidden="true"
    @click="close"
  />
  <aside
    ref="panel"
    class="assistant-panel"
    data-testid="assistant-panel"
    role="dialog"
    :aria-label="t('assistant.title')"
    :aria-modal="shown && !wide ? 'true' : undefined"
    :aria-hidden="shown ? 'false' : 'true'"
    :data-open="shown ? 'true' : 'false'"
  >
    <template v-if="shown">
      <header class="assistant-head">
        <h2 class="assistant-title">
          <HubIcon
            class="assistant-title-icon"
            :name="MODE_ICONS[mode]"
          />
          {{ t('assistant.title') }}
        </h2>
        <AssistantModeSwitch
          v-if="choosesMode"
          class="assistant-head-mode"
          :mode="mode"
          @choose="choose"
        />
        <ion-button
          v-if="state.thread.bubbles.length"
          fill="clear"
          size="small"
          color="medium"
          data-testid="assistant-new"
          :aria-label="t('assistant.newConversation')"
          :title="t('assistant.newConversation')"
          @click="assistant.newConversation()"
        >
          <HubIcon
            slot="icon-only"
            name="ion:create-outline"
          />
        </ion-button>
        <ion-button
          fill="clear"
          size="small"
          color="medium"
          data-testid="assistant-close"
          :aria-label="t('assistant.close')"
          :title="t('assistant.close')"
          @click="close"
        >
          <HubIcon
            slot="icon-only"
            name="ion:close-outline"
          />
        </ion-button>
      </header>
      <AssistantPageContext
        v-if="pageContext"
        :context="pageContext"
      />

      <div
        ref="thread"
        class="assistant-thread"
        data-testid="assistant-thread"
        role="log"
        aria-live="polite"
      >
        <template v-if="state.thread.bubbles.length === 0">
          <AssistantEmpty
            v-if="pageContext?.prompt"
            :text="pageContext.prompt"
            :shortcuts="pageContext.suggestion ? [pageContext.suggestion] : []"
            @ask="ask"
          />
          <slot
            v-else
            name="empty"
            :setup="state.thread.setup"
            :ask="ask"
          >
            <AssistantEmpty @ask="ask" />
          </slot>
        </template>
        <AssistantMessage
          v-for="bubble in state.thread.bubbles"
          :key="bubble.id"
          :bubble="bubble"
          :screen-exists="screenExists"
          :name-of="nameOf"
          :app-name-of="appNameOf"
          :plan-offer="planOffer"
          :plan-url="planUrl"
          :can-report="canReport"
          @go="go"
          @retry="assistant.retry()"
          @new-conversation="assistant.newConversation()"
          @sign-in="signIn"
          @report="reporting = bubble"
          @open-plan="openPlan"
        >
          <AssistantPageReceipt
            v-for="(receipt, index) in bubble.pageReceipts"
            :key="index"
            :receipt="receipt"
            :screen-exists="screenExists"
            @go="openFromReceipt"
          />
          <ion-button
            v-if="seeOnPage?.id === bubble.id"
            class="assistant-see-on-page"
            data-testid="assistant-see-on-page"
            @click="close"
          >
            {{ t(seeOnPage.key) }}
          </ion-button>
        </AssistantMessage>
      </div>

      <footer class="assistant-foot">
        <p
          v-if="offline"
          class="assistant-foot-note"
          role="status"
          data-testid="assistant-offline"
        >
          <HubIcon name="ion:cloud-offline-outline" />
          <span>{{ t('assistant.offline') }}</span>
        </p>
        <div
          v-if="noPlan"
          class="assistant-foot-note assistant-foot-note--plan"
          role="status"
          data-testid="assistant-no-plan"
        >
          <span>{{ t('assistant.errors.noPlan') }}</span>
          <a
            v-if="planOffer === 'link'"
            class="assistant-foot-upgrade"
            :href="planUrl"
            target="_blank"
            rel="noopener"
            data-testid="assistant-no-plan-upgrade"
            @click="openPlan"
          >
            <HubIcon name="ion:sparkles-outline" />
            {{ t('assistant.upgrade') }}
          </a>
          <span
            v-else-if="planOffer === 'note'"
            data-testid="assistant-spent-note"
          >{{ t(spentNoteKeyOf(config)) }}</span>
        </div>
        <p
          v-else-if="note"
          class="assistant-foot-note"
          role="status"
          data-testid="assistant-usage"
        >
          {{ usageText }}
        </p>
        <AssistantComposer :offline="offline || noPlan" />
      </footer>
    </template>
  </aside>
  <AssistantConfirm
    :card="state.confirm?.card ?? null"
    :more="state.confirm?.more ?? false"
    @decide="(accepted, typed, stop) => assistant.decide(accepted, typed, stop)"
  />
  <AssistantReport
    v-if="canReport"
    :bubble="reporting"
    @close="reporting = null"
  />
</template>

<style scoped>
.assistant-veil {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgb(0 0 0 / 0.32);
}
.assistant-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  container: assistant-panel / inline-size;
  display: flex;
  flex-direction: column;
  width: min(420px, 100%);
  padding-top: var(--ion-safe-area-top, 0px);
  border-left: 1px solid var(--ion-border-color, #e3e5e8);
  background: var(--ion-card-background, var(--ion-background-color, #fff));
  color: var(--ion-text-color, #1a1c20);
  transform: translateX(100%);
  visibility: hidden;
  /* Closing: it slides out, then hides (and leaves the tab order). */
  transition:
    transform 0.2s ease,
    visibility 0s linear 0.2s;
}
.assistant-panel[data-open='true'] {
  transform: none;
  visibility: visible;
  /* Opening: visible at once, so its box can take the cursor while it slides in. A hidden element cannot take the
     focus, and a visibility transitioned in is still hidden on its first frame (ui#86). */
  transition:
    transform 0.2s ease,
    visibility 0s;
}
@media (min-width: 768px) {
  .assistant-panel {
    width: var(--assistant-width);
  }
}
@media (prefers-reduced-motion: reduce) {
  /* Open or closed (it always says which): as strong as the open rule, so neither state moves. */
  .assistant-panel[data-open] {
    transition: none;
  }
}
.assistant-head {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 52px;
  padding: 0 6px 0 16px;
  border-bottom: 1px solid var(--ion-border-color, #e3e5e8);
}
.assistant-title {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.assistant-title-icon {
  flex: none;
  color: var(--ion-color-primary);
}
.assistant-head-mode {
  flex: none;
}
/* Too narrow for the title, the two modes and the buttons on one line: the modes go under them. */
@container assistant-panel (max-width: 24rem) {
  .assistant-head:has(.assistant-head-mode) {
    flex-wrap: wrap;
  }
  .assistant-head-mode {
    flex: 1 0 100%;
    order: 1;
  }
}
.assistant-thread {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.assistant-foot {
  flex: none;
}
.assistant-see-on-page {
  min-height: var(--ep-touch-min);
  margin: 0;
}
.assistant-foot-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 8px 16px 0;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--ion-color-medium-shade, #5f6368);
}
.assistant-foot-upgrade {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--ion-color-primary);
  font-weight: 600;
  text-decoration: none;
}
</style>

<style>
/* Docked from 768 px: the shell's pane leaves the panel its width, so the screen beside keeps working. */
:root {
  --assistant-width: clamp(360px, 30vw, 420px);
}
html.assistant-docked ion-app > ion-split-pane {
  right: var(--assistant-width);
}
</style>
