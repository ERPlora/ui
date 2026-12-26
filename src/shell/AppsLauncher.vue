<script setup lang="ts">
// The «My apps» sheet lists the same apps as the Home grid (`useMyApps`). With the shell's Home on (the
// hub) «Home» goes first whatever state the list is in. An app's page is a lazy chunk: one that did not arrive is handled by the
// shell router (`view-load.ts`); a page that fails for any other reason is said here, naming the app.
// On a phone the bar lists «My apps» in its «⋮»: there the launcher paints no button and opens through `open`.
import {
  IonButton,
  IonButtons,
  IonHeader,
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import { useSyllables } from '../components/DataTable/nameSyllables';
import EmptyState from '../components/EmptyState/EmptyState.vue';
import HubIcon from './HubIcon.vue';
import { type MyApp, useMyApps } from './my-apps';
import { vNativeAria } from './native-aria';
import { useSession } from './session';
import { useShellConfig } from './shell-config';
import { toast } from './toast';
import { isViewLoadError } from './view-load';

withDefaults(defineProps<{ showButton?: boolean }>(), { showButton: true });
const isOpen = defineModel<boolean>('open', { default: false });

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const { me, status } = useSession();
const { home, homePath } = useShellConfig();
const apps = useMyApps();

const view = computed<'apps' | 'empty' | 'loading' | 'error'>(() => {
  if (me.value) return apps.value.length > 0 ? 'apps' : 'empty';
  return status.value === 'error' ? 'error' : 'loading';
});

/** A word that may be wider than its tile, such as «Automatizaciones»; a shorter one fits the narrowest. */
const LONG_WORD = /\p{L}{13,}/gu;
const syllables = useSyllables(() => isOpen.value && apps.value.some((app) => app.name.search(LONG_WORD) >= 0));
const tileName = (app: MyApp): string => app.name.replace(LONG_WORD, (word) => syllables.value(word));

const stateText = (app: MyApp): string | undefined =>
  app.state === 'on' ? undefined : t(`home.state.${app.state}`);
const tileLabel = (app: MyApp): string => [app.name, stateText(app)].filter(Boolean).join(', ');

function goHome(): void {
  isOpen.value = false;
  void router.push(homePath);
}

async function open(app: MyApp): Promise<void> {
  const path = app.path;
  if (!path) return;
  isOpen.value = false;
  try {
    await router.push(path);
  } catch (error) {
    // The router already opened it in a fresh document, or said why it could not (`view-load.ts`).
    if (isViewLoadError(error)) return;
    console.error(`shell: could not open the app ${app.id}`, error);
    toast({
      message: t('launcher.openFailed', { app: app.name }),
      tone: 'error',
      duration: 0,
      id: 'apps-launcher-open',
      action: {
        label: t('launcher.retry'),
        // The browser keeps a failed dynamic import failed for the life of the document, so a retry
        // inside the SPA fails again: load the app's page afresh (Vite's advice for a lost chunk).
        run: () => window.location.assign(router.resolve(path).href),
      },
    });
  }
}
</script>

<template>
  <ion-button
    v-if="showButton"
    v-native-aria="{ 'aria-expanded': String(isOpen) }"
    data-testid="topbar-apps"
    :aria-label="t('launcher.title')"
    :title="t('launcher.title')"
    aria-haspopup="dialog"
    @click="isOpen = true"
  >
    <HubIcon
      slot="icon-only"
      name="ion:apps-outline"
      aria-hidden="true"
    />
  </ion-button>
  <ion-modal
    data-testid="apps-launcher"
    class="apps-launcher-sheet"
    :is-open="isOpen"
    :initial-breakpoint="1"
    :breakpoints="[0, 1]"
    @did-dismiss="isOpen = false"
  >
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ t('launcher.title') }}</ion-title>
        <ion-buttons slot="end">
          <ion-button
            data-testid="apps-launcher-close"
            :aria-label="t('launcher.close')"
            :title="t('launcher.close')"
            @click="isOpen = false"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close"
              aria-hidden="true"
            />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <div class="apps-launcher-body">
      <ul
        v-if="home || view === 'apps'"
        class="apps-launcher-grid"
      >
        <li v-if="home">
          <button
            type="button"
            class="apps-launcher-app"
            data-testid="apps-launcher-home"
            :title="t('home.title')"
            :aria-label="t('home.title')"
            :aria-current="route.path === homePath ? 'page' : undefined"
            @click="goHome"
          >
            <span class="apps-launcher-tile">
              <HubIcon
                name="ion:home-outline"
                aria-hidden="true"
              />
            </span>
            <span class="apps-launcher-name">{{ t('home.title') }}</span>
          </button>
        </li>
        <template v-if="view === 'apps'">
          <li
            v-for="app in apps"
            :key="app.id"
          >
            <button
              type="button"
              class="apps-launcher-app"
              data-testid="apps-launcher-app"
              :title="app.name"
              :aria-label="tileLabel(app)"
              :disabled="!app.path"
              @click="open(app)"
            >
              <span class="apps-launcher-tile">
                <HubIcon
                  :name="app.icon"
                  aria-hidden="true"
                />
              </span>
              <span class="apps-launcher-name">{{ tileName(app) }}</span>
              <span
                v-if="stateText(app)"
                class="apps-launcher-state"
              >{{ stateText(app) }}</span>
            </button>
          </li>
        </template>
      </ul>
      <EmptyState
        v-if="view === 'empty'"
        icon="apps-outline"
        :heading="t('home.empty.title')"
        :message="t('home.empty.body')"
        data-testid="apps-launcher-empty"
      />
      <p
        v-else-if="view === 'error'"
        class="apps-launcher-message"
        role="alert"
        data-testid="apps-launcher-error"
      >
        {{ t('launcher.error') }}
      </p>
      <p
        v-else-if="view === 'loading'"
        class="apps-launcher-message"
        role="status"
        data-testid="apps-launcher-loading"
      >
        <ion-spinner
          name="crescent"
          aria-hidden="true"
        />
        {{ t('launcher.loading') }}
      </p>
    </div>
  </ion-modal>
</template>

<style scoped>
/* Ionic's auto-height sheet: as tall as its tiles up to 80% of the page it covers, never of the screen, whose `vh` in
   Chrome on a tablet also counts the address bar. Ionic's wrapper is a column its page shrinks into, so the tiles scroll
   under the title. Ionic Vue wraps the content in a `.ion-page` of its own (no scope attribute): reached with :deep. */
.apps-launcher-sheet {
  --height: auto;
  --max-height: 80%;
}

.apps-launcher-sheet::part(content) {
  display: flex;
  flex-direction: column;
}

.apps-launcher-sheet :deep(.ion-page) {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  contain: content;
}

.apps-launcher-body {
  overflow: auto;
  padding: 4px 12px calc(16px + var(--ion-safe-area-bottom, 0px));
}

/* A filled tile with the icon and the name under it, three per row on a phone. */
.apps-launcher-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.apps-launcher-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 10px 4px;
  border: 0;
  border-radius: var(--ep-radius, 12px);
  background: transparent;
  color: var(--ion-text-color);
  font: inherit;
  cursor: pointer;
}

.apps-launcher-app:hover:not(:disabled) {
  background: color-mix(in oklab, var(--ion-text-color) 6%, transparent);
}

.apps-launcher-app:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}

.apps-launcher-app:disabled {
  cursor: default;
  opacity: 0.6;
}

.apps-launcher-tile {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
  font-size: 26px;
}

/* A name breaks between words, or at a syllable of a long one with its hyphen, never where Ionic's `body` would break a
   word. One of more than two lines ends in «…»: the whole of it is the tile's title and accessible name. */
.apps-launcher-name {
  display: -webkit-box;
  max-width: 100%;
  overflow: hidden;
  overflow-wrap: normal;
  text-overflow: ellipsis;
  font-size: 0.8125rem;
  line-height: 1.25;
  text-align: center;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.apps-launcher-state {
  font-size: 0.75rem;
  color: var(--ion-color-medium);
}

.apps-launcher-message {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 24px 0;
  color: var(--ion-color-medium);
  text-align: center;
}
</style>
