<script setup lang="ts">
// The one layout of the shell screens: a single `ion-content`, so every view shares the same container,
// padding and margins.
//
// `fill` is a list page: the `detail-fill` box holds a `.page-fill` stack (polish.css) in which what sits
// above or under the list keeps its height and a DataTable `fill` takes the rest, with its toolbar and
// footer fixed and its rows scrolling inside; on a phone the list grows with its rows instead (one scroll).
//
// Tabs with `to` follow the route, and selecting one replaces the address, so Back leaves the section
// instead of walking its tabs.
import { IonContent, IonFooter, IonLabel, IonPage, IonSegment, IonSegmentButton, IonToolbar } from '@ionic/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import AppPageContent from './AppPageContent.vue';
import AppTopbar from './AppTopbar.vue';
import HubIcon from './HubIcon.vue';
import { useSurface } from './surface';
import { bindTabbar, type ShellTab } from './tabbar';
import { bindTabbarPeek } from './tabbar-peek';

const props = withDefaults(
  defineProps<{
    /** Title of the view (to AppTopbar), and its level-1 heading unless `headingOnScreen`. */
    title: string;
    /** Where Back goes when the person did not come down from another screen (AppTopbar's `backHref`). */
    backHref?: string;
    /** Asked before Back leaves the screen (unsaved changes): `false` keeps it. */
    beforeBack?: () => boolean | Promise<boolean>;
    /** Inner layout: fluid for data/tables; `detail`/`detail-fill` for reading, forms and settings;
     *  `fill` for a list page whose DataTable `fill` takes the height left between topbar and tabbar. */
    contentLayout?: 'fluid' | 'detail' | 'detail-fill' | 'fill';
    /** The view already paints its own `<h1>`: the toolbar title drops the heading role. */
    headingOnScreen?: boolean;
    /** The sections of the page, painted as the footer tabbar; none = no tabbar. */
    tabs?: ShellTab[];
    /** Accessible name of the tab strip («Billing sections»); default «Sections». */
    tabsLabel?: string;
  }>(),
  { backHref: undefined, beforeBack: undefined, contentLayout: 'fluid', headingOnScreen: false, tabs: () => [], tabsLabel: undefined },
);

/** The active tab id (`v-model:tab`); tabs with `to` take it from the route instead. */
const tab = defineModel<string>('tab');

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { isWeb } = useSurface();

const visibleTabs = computed(() => props.tabs.filter((item) => !item.webOnly || isWeb.value));
const routeTab = computed(
  () => visibleTabs.value.find((item) => item.to && (route.path === item.to || route.path.startsWith(`${item.to}/`)))?.id,
);
const activeTab = computed(() => routeTab.value ?? tab.value ?? visibleTabs.value[0]?.id);
const section = computed(() => visibleTabs.value.find((item) => item.id === activeTab.value)?.label);

/** Whether the router got to `to`: a guard that keeps the screen («Keep editing») answers with a failure, and a screen
 *  whose file never arrived throws, which the shell's router has already told the person (`view-load.ts`). */
async function reaches(to: string): Promise<boolean> {
  try {
    return !(await router.replace(to));
  } catch {
    return false;
  }
}

async function onTabChange(event: CustomEvent<{ value?: string | number }>): Promise<void> {
  const id = String(event.detail.value ?? '');
  const target = visibleTabs.value.find((item) => item.id === id);
  if (!target || id === activeTab.value) return;
  // The segment checks the touched tab itself. When the screen stays, it goes back to the screen's tab: left on the
  // touched one, a second tap would not even reach us.
  if (target.to && !(await reaches(target.to))) {
    (event.target as HTMLElement & { value?: string }).value = activeTab.value;
    return;
  }
  tab.value = id;
}

// ── Footer strip wiring ─────────────────────────────────────────────────────
// `bindTabbar` says WHETHER the strip hides tabs (edge fade), keeps the checked tab in view and
// drags with a mouse; `bindTabbarPeek` sizes the tabs so that on a phone the next one peeks. Wired
// WHEN the strip appears, not only at mount: the tabs (ours or a view's own `#footer`) can arrive
// later, over the network. A DOM observer and not `onUpdated`: the footer renders inside `ion-page`.
const page = ref<{ $el?: HTMLElement } | null>(null);
let unbind: (() => void) | null = null;
/** The strip already wired, so it is never wired twice nor left wired once gone. */
let bound: HTMLElement | null = null;
let observer: MutationObserver | null = null;

function syncTabbar(): void {
  if (bound?.isConnected) return;
  const segment = page.value?.$el?.querySelector<HTMLElement>('ion-footer ion-segment') ?? null;
  unbind?.();
  unbind = null;
  bound = segment;
  if (!segment) return;
  // Unbound in reverse: the peek gives the strip back its stylesheet width before the fade stops.
  const unbindStrip = bindTabbar(segment);
  const unbindPeek = bindTabbarPeek(segment);
  unbind = () => {
    unbindPeek();
    unbindStrip();
  };
}

onMounted(async () => {
  await nextTick();
  syncTabbar();
  const root = page.value?.$el;
  if (!root) return;
  observer = new MutationObserver(syncTabbar);
  observer.observe(root, { childList: true, subtree: true });
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  unbind?.();
  unbind = null;
  bound = null;
});
</script>

<template>
  <ion-page ref="page">
    <AppTopbar
      :title="title"
      :section="section"
      :back-href="backHref"
      :before-back="beforeBack"
      :title-is-heading="!headingOnScreen"
    >
      <template
        v-if="$slots.actions"
        #actions
      >
        <slot name="actions" />
      </template>
    </AppTopbar>

    <!-- fullscreen=false: the ion-content sits STRICTLY between the topbar and the footer (it does not
         scroll behind them). The shell's rounded content card (polish.css) needs it: with fullscreen
         its two top corners hid behind the opaque topbar. -->
    <ion-content
      :fullscreen="false"
      class="ion-padding"
    >
      <AppPageContent>
        <div
          v-if="contentLayout !== 'fluid'"
          class="hub-detail-shell"
          :class="{ 'hub-detail-shell--fill': contentLayout === 'detail-fill' || contentLayout === 'fill' }"
        >
          <div
            v-if="contentLayout === 'fill'"
            class="page-fill"
          >
            <slot />
          </div>
          <slot v-else />
        </div>
        <slot v-else />
      </AppPageContent>
    </ion-content>

    <slot name="footer" />

    <ion-footer
      v-if="visibleTabs.length"
      class="ion-no-border section-tabbar"
    >
      <ion-toolbar>
        <ion-segment
          class="tabbar"
          :value="activeTab"
          :aria-label="tabsLabel ?? t('tabbar.label')"
          @ion-change="onTabChange"
        >
          <ion-segment-button
            v-for="item in visibleTabs"
            :key="item.id"
            :value="item.id"
            :data-testid="`tab-${item.id}`"
          >
            <HubIcon :name="item.icon" />
            <ion-label>{{ item.label }}</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-footer>
  </ion-page>
</template>

<style scoped>
/* The box a page measures a height by (`cqh`), never the screen (`vh`), which in Chrome on a tablet also counts the
   address bar. Ionic's ion-content already contains its size. */
ion-content {
  container-type: size;
}
</style>
