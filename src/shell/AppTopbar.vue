<script setup lang="ts">
// With the hub's sidebar the bar also carries the rail toggle and «My apps» (the modules are not in the
// menu); both, and the pieces of the bar (the project's `chrome.topbar`, then each app's route marked `meta.topbar`),
// are authenticated chrome, only behind its gate (useChromeVisible).
// On a narrow page (useNarrowPage: a phone, or a tablet beside the docked assistant) the end of the bar holds two
// buttons, the bell always one of them: when the view's actions, «My apps» and the pieces of the bar do not fit beside
// it, or the view brings two or more actions (three text actions leave the title as «Flo…» at 390 px), they all go into
// one «⋮» («More actions»). Material's top app bar, Apple's navigation bars and Polaris' page header roll them up the
// same way. There the bell takes the room of one button, its count a badge on its corner: its pill left
// «Automatizaci…» at 375 px beside «⋮» and the project's help. At any width, the view's actions alone go into «⋮» while
// they would leave the title cut (useCrowdedTitle).
import { IonBackButton, IonButton, IonButtons, IonHeader, IonMenuButton, IonTitle, IonToolbar } from '@ionic/vue';
import { Comment, type Component, computed, Fragment, inject, ref, Text, useSlots, type VNode } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import ActionBell from './action-center/ActionBell.vue';
import TitleText from '../components/TitleText/TitleText.vue';
import AppsLauncher from './AppsLauncher.vue';
import HubIcon from './HubIcon.vue';
import { useLeaveQuestion } from './leave-question';
import { vNativeAria } from './native-aria';
import { useNarrowPage } from './narrow-page';
import { useChromeVisible, useShellConfig } from './shell-config';
import { railCollapsed } from './sidebar';
import { useCrowdedTitle } from './title-room';
import { goBack, type IonicNavigation, landing, parentPath } from './topbar-back';
import TopbarMore from './TopbarMore.vue';

const props = withDefaults(
  defineProps<{
    /** Title of the view. */
    title: string;
    /** The section on screen (the active tab of the page), said after the title, muted. */
    section?: string;
    /**
     * Where Back goes when the person did not come down from another screen. With the shell's Home (the hub) Back is on
     * every screen but Home and this defaults to the screen it hangs from; without it (the SaaS) only a screen that
     * passes it has Back.
     */
    backHref?: string;
    /** Asked before Back leaves (unsaved changes): `false` keeps the screen. */
    beforeBack?: () => boolean | Promise<boolean>;
    /**
     * Is this title the main heading of the screen? `true` by default: a screen opts
     * OUT only when it already paints its own `<h1>`; two level-1 headings is the twin defect.
     */
    titleIsHeading?: boolean;
  }>(),
  { section: undefined, backHref: undefined, beforeBack: undefined, titleIsHeading: true },
);

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const { sidebar, chrome, topbars, actionNotices, home, homePath } = useShellConfig();
/** Ionic's router, provided app-wide by the shell's (absent where a test mounts the bar alone). */
const ionic = inject<IonicNavigation | null>('navManager', null);
const chromeVisible = useChromeVisible();

/** The hub's chrome of the bar (rail toggle, «My apps»): with its sidebar, behind the gate. */
const hubChrome = computed(() => Boolean(sidebar) && chromeVisible.value);
const railLabel = computed(() => (railCollapsed.value ? t('topbar.expandMenu') : t('topbar.collapseMenu')));
/** The pieces of the bar, behind the same gate: the project's (the assistant), then each app's, in route order. */
const pieces = computed<Component[]>(() =>
  chromeVisible.value ? [chrome?.topbar, ...(topbars ?? [])].filter((piece) => piece !== undefined) : [],
);
const bell = computed(() => Boolean(actionNotices) && chromeVisible.value);
/** The title as it reads, with its section: the tooltip of a title the bar has to end in «…». */
const wholeTitle = computed(() => [props.title, props.section].filter(Boolean).join(' · '));
const appsOpen = ref(false);

const narrow = useNarrowPage();

const slots = useSlots();
/** How many actions the view puts in the bar: its rendered nodes, without what a `v-if` left out. */
function countNodes(nodes: VNode[]): number {
  return nodes.reduce((count, node) => {
    if (node.type === Fragment) return count + countNodes(node.children as VNode[]);
    if (node.type === Comment || (node.type === Text && !String(node.children).trim())) return count;
    return count + 1;
  }, 0);
}
/** The view's actions in the bar, as the last render counted them. */
let actionsCount = 0;
const titleText = ref<HTMLElement | null>(null);
const crowded = useCrowdedTitle(titleText, () => wholeTitle.value, () => actionsCount);
/** Whether «My apps» and the pieces of the bar go into «⋮» with the view's actions: on a narrow page, when they do not
 *  fit beside the bell. Called while rendering, so it follows what the view's slot shows. */
function folded(): boolean {
  actionsCount = countNodes(slots.actions?.() ?? []);
  if (!narrow.value) return false;
  const others = [hubChrome.value, bell.value].filter(Boolean).length + pieces.value.length;
  return actionsCount > 1 || actionsCount + others > 2;
}
/** Whether the view's actions go into «⋮»: with the rest, or alone while they would leave the title cut. */
function actionsFolded(): boolean {
  return folded() || (crowded.value && actionsCount > 0);
}

// Read once, on the screen the bar opened on: Ionic keeps a page mounted under the next one, and its Back stays its own
// (Back added to or taken from Ionic's `ion-buttons` while mounted is lost besides). A screen with its own frame
// (`meta.chrome: false`, a customer's public page) hangs from no screen of the shell.
const inShell = home && route.meta.chrome !== false && route.path !== homePath;
const ownParent = inShell ? parentPath(router, route, homePath) : undefined;
const backTarget = computed(() => props.backHref || ownParent);
const mayLeave = useLeaveQuestion();

async function back(): Promise<void> {
  const to = backTarget.value;
  if (!to || !ionic) return;
  if (props.beforeBack && !(await props.beforeBack())) return;
  if (!(await mayLeave())) return;
  goBack(ionic, to, { homePath, ...landing(window), go: (delta) => router.go(delta) });
}
</script>

<template>
  <ion-header class="ion-no-border app-topbar">
    <ion-toolbar>
      <ion-buttons slot="start">
        <!-- Ionic's button for its look; the click is ours (it replaces Ionic's) so the page is asked first and Home
             is never stacked twice. -->
        <ion-back-button
          v-if="backTarget"
          v-native-aria="{ 'aria-label': t('topbar.back') }"
          data-testid="topbar-back"
          text=""
          icon="arrow-back-outline"
          :default-href="backTarget"
          :title="t('topbar.back')"
          @click="back"
        />
        <!-- Seen only where the shell has its side menu (the same gate): elsewhere it opened nothing. Shown and
             hidden, never added or removed: the bar keeps its children while a session comes or goes. `auto-hide`
             off: Ionic hides the button until its `ion-menu` registers, which happens after the screen is
             painted, so a phone showed the page with no way out of it. Hiding it where the menu is pinned (≥lg)
             is the stylesheet's job: `polish.css`. -->
        <ion-menu-button
          v-show="chromeVisible"
          v-native-aria="{ 'aria-label': t('topbar.menu') }"
          class="menu-toggle"
          :auto-hide="false"
          :title="t('topbar.menu')"
        />
        <!-- Folds the pinned menu to a rail of icons and opens it
             again. Desktop only (polish.css hides .rail-toggle below lg, where the drawer rules). -->
        <ion-button
          v-if="hubChrome"
          v-native-aria="{ 'aria-expanded': String(!railCollapsed) }"
          class="rail-toggle"
          fill="clear"
          data-testid="topbar-rail"
          :aria-label="railLabel"
          :title="railLabel"
          @click="railCollapsed = !railCollapsed"
        >
          <HubIcon
            slot="icon-only"
            name="lucide:panel-left"
          />
        </ion-button>
      </ion-buttons>

      <!-- The name of the screen, and its heading: `role`/`aria-level` on the host rather
           than a separate `<h1>`, so the ear reads exactly what the eye reads. -->
      <ion-title
        :role="titleIsHeading ? 'heading' : undefined"
        :aria-level="titleIsHeading ? '1' : undefined"
        :title="wholeTitle"
      >
        <span
          ref="titleText"
          class="topbar-title"
        >
          <TitleText :text="title" />
          <template v-if="section">{{ ' ' }}<span class="topbar-section">{{ section }}</span></template>
        </span>
      </ion-title>

      <ion-buttons slot="end">
        <TopbarMore
          v-if="actionsFolded()"
          v-slot="{ closeThen }"
        >
          <slot name="actions" />
          <template v-if="folded()">
            <ion-button
              v-if="hubChrome"
              data-testid="topbar-more-apps"
              @click="closeThen(() => (appsOpen = true))"
            >
              <HubIcon
                slot="start"
                name="ion:apps-outline"
              />
              {{ t('launcher.title') }}
            </ion-button>
            <component
              :is="piece"
              v-for="(piece, index) in pieces"
              :key="index"
            />
          </template>
        </TopbarMore>
        <slot
          v-else
          name="actions"
        />
        <!-- Its sheet stays in the bar when «My apps» is a row of «⋮»: the menu's content goes when the menu closes. -->
        <AppsLauncher
          v-if="hubChrome"
          v-model:open="appsOpen"
          :show-button="!folded()"
        />
        <template v-if="!folded()">
          <component
            :is="piece"
            v-for="(piece, index) in pieces"
            :key="index"
          />
        </template>
        <ActionBell
          v-if="bell"
          :compact="narrow"
        />
      </ion-buttons>
    </ion-toolbar>
  </ion-header>
</template>

<style scoped>
/* A long title never covers the buttons. In ios Ionic lays the title `position: absolute` across the WHOLE toolbar
   and keeps it off the buttons with `padding: 0 90px`, which Tailwind's preflight wipes (and 90px
   would not clear two actions anyway). So, as for sheets (global.css), the title goes back into
   the toolbar's row, between the button groups, where its own `.toolbar-title` cuts it with «…».
   The title's box takes what its text needs and both groups share the rest alike (never less than their buttons
   need): centred on the bar while it fits, whatever each group holds (the bell grows into a pill), and a longer one
   takes all the room the buttons leave and goes on to a second line, as Material's medium top app bar does; only
   past two lines, or on a word wider than that room, it ends in «…», with the whole title in its tooltip. Equal thirds cut
   «Configuración de VeriFactu · Configuración» at 820 and 1280 px with room to spare beside the buttons. */
.app-topbar ion-toolbar.ios::part(content) {
  flex: 0 1 auto;
}

.app-topbar ion-toolbar.ios > ion-buttons {
  flex: 1 1 0;
  min-width: max-content;
}

.app-topbar ion-toolbar.ios > ion-buttons[slot='end'] {
  justify-content: flex-end;
}

.app-topbar ion-title.ios {
  position: relative;
  padding-inline: 4px;
}

/* Ionic's iOS back button is as wide as its arrow: the size of the bar's other icon buttons, arrow centred. */
.app-topbar ion-back-button {
  --min-width: 38px;
  --min-height: 40px;
  --icon-margin-start: 0;
  --icon-margin-end: 0;
}

/* Ionic's own box keeps its title on one line: the text wraps inside it, in two lines that fit the bar's 44 px.
   Only between words: Ionic's `body` breaks a long word anywhere, which left «Automatizacion» over «es» on a phone.
   A word wider than the room ends in «…» instead, the whole title in its tooltip. */
.topbar-title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  white-space: normal;
  overflow-wrap: normal;
  word-break: normal;
  text-overflow: ellipsis;
  line-height: 1.2;
}
</style>
