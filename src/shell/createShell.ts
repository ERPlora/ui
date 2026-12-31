// `createShell()` returns the app without mounting it; the project's entry mounts after
// `router.isReady()`:
//
//   const { app, router } = await createShell({ routes, session, status });
//   await router.isReady();
//   app.mount('#app');
//
// The boot hooks patch Ionic's elements, whether `@ionic/vue` has registered them yet or not.
import './boot/ionic-select-text.boot';
import './boot/ionic-select-interface.boot';
import './boot/ionic-labels.boot';

import { IonicVue } from '@ionic/vue';
import { addIcons } from 'ionicons';
import { type App, type Component, createApp, defineAsyncComponent, type Ref, watch } from 'vue';
import type { Router, RouteRecordRaw, RouterHistory } from 'vue-router';

// Ionic base CSS + utilities. Dark mode by class (`.ion-palette-dark`, set by `bootTheme`).
import '@ionic/vue/css/core.css';
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';
import '@ionic/vue/css/palettes/dark.class.css';
// After core.css, whose rule for a window opened over another one it replaces.
import './theme/stacked-modals.css';
// How a text wraps comes first: a sheet or a component that needs its own rule wins over it.
import './theme/text.css';
// The optional palettes go after the variables to win the cascade.
import './theme/print.css';
import './theme/variables.css';
import './theme/palettes.css';
import './theme/glass.css';
import './theme/brand.css';
import './theme/erplora-logo.css';
import './theme/tabbar.css';
import './theme/polish.css';
import './theme/order-ticket.css';
import './theme/order-board.css';
import './theme/stat-card.css';
import './theme/charts.css';
import './theme/prose.css';
import './theme/global.css';

import type { ActionNoticeSource } from './action-center/types';
import AppRoot from './App.vue';
import { stopClicksOnClosingOverlays } from './boot/closing-overlays';
import { stopGhostClicks } from './boot/ghost-clicks';
import { stopClicksOnDisabledButtons } from './boot/ionic-disabled-click';
import { fitTheAppAboveTheKeyboard, opensAKeyboardOnScreen } from './boot/keyboard-fit';
import { openPopoversWhereTheyFit } from './boot/popover-room';
import { repaintSelectsWhenTheirWordsChange } from './boot/select-option-text';
import { installTrustedTypesPolicy } from './boot/trusted-types.boot';
import { createShellI18n, type ShellI18nOptions, shellLocale } from './i18n';
import { ION_ICONS } from './icons';
import { createShellRouter } from './router';
import { provideSession, type SessionMe, type SessionStatus } from './session';
import { provideShellConfig, type ShellChrome } from './shell-config';
import type { ShellSidebar } from './sidebar';
import { bootSurface, type Surface } from './surface';
import { bootTheme, type ThemeContrast } from './theme';
import { provideUserMenu, type ShellUserMenu } from './user-menu';

export interface CreateShellOptions {
  /**
   * The app routes (each app's `routes.ts`); the 404 catch-all is appended by the shell. A route marked
   * `meta.background` is no screen: its component is the app's piece that runs on every screen, mounted beside the pane.
   * Nor is one marked `meta.topbar`: its component is the app's piece of the topbar, mounted beside the project's.
   */
  routes: RouteRecordRaw[];
  /** `base.session.me`. */
  session: Ref<SessionMe | undefined>;
  /** State of the stream that carries it. */
  status: Ref<SessionStatus>;
  /** Where to sign in, outside the SPA (hub: `spa-config.loginUrl`, the SaaS's login). Default `/login`. */
  loginPath?: string;
  /** Path of «Home» (menu brand, 404). Default `/`. */
  homePath?: string;
  /** «Contact Support» of the 404: a `mailto:`. Default none: the 404 offers Home only. */
  supportHref?: string;
  /**
   * The shell's Home (the hub): HomePage at `/`, the apps as a grid, and «Home» first in the menu.
   * Default off (the SaaS has its own landing and its own menu).
   */
  home?: boolean;
  /**
   * The hub's side menu (`sidebar.ts`): the platform's entries whose screen exists
   * instead of the session's menu, the QR «Open on your phone» in its footer, and in the topbar the
   * rail toggle and «My apps» (the modules are not in the menu). Default none: the SaaS's menu is
   * the one of its session.
   */
  sidebar?: ShellSidebar;
  /**
   * The project's pieces of the authenticated chrome (a piece at the end of the topbar and «Upgrade plan» in the
   * side menu's footer). Default none.
   */
  chrome?: ShellChrome;
  /**
   * The source of the notices that need an action: the bell in the topbar, the card of a new one and the panel.
   * Called once for each person who signs in. Default none: no bell, card or panel.
   */
  actionNotices?: () => ActionNoticeSource;
  /** App catalogues (`en` + `es`), merged over the shell's. */
  messages?: ShellI18nOptions['messages'];
  /** Router history. Default `createWebHistory()`. */
  history?: RouterHistory;
  /**
   * The surface, when the entry knows it (the server's `spa-config`).
   * Default: detected (`surface.ts`: the Tauri bridge, the app user agent, `?surface=`,
   * `<html data-surface>`). It lands on `<html data-surface>` and, off the web, `html.in-app-shell`.
   */
  surface?: Surface;
  /** `'aa'`: the accessible colours (theme.ts). Default: `DEFAULT_THEME_CONTRAST`. */
  contrast?: ThemeContrast;
  /** The user menu: the project's entries and Sign out (the theme is always there). */
  userMenu?: ShellUserMenu;
  /**
   * Where the script URLs the Trusted Types `default` policy admits may be, each a bare `https://host[:port]` or
   * one with a path ending in `/`, which admits that path and below only (`boot/trusted-types.boot.ts`). Default
   * none. The SaaS: `https://js.stripe.com` and `https://www.google.com/recaptcha/` +
   * `https://www.gstatic.com/recaptcha/` (Stripe.js and reCAPTCHA set their scripts' `src` without a policy of
   * their own); its CSP `script-src` still gates them.
   */
  trustedScriptOrigins?: readonly string[];
}

export async function createShell(options: CreateShellOptions): Promise<{ app: App; router: Router }> {
  // Before anything writes HTML: only `<svg>` goes through innerHTML in production, and a script URL
  // only from the origins the project trusts.
  installTrustedTypesPolicy(window, import.meta.env.DEV, options.trustedScriptOrigins ?? []);
  // The shell and the apps paint `<ion-icon name=…>`: without the registry it renders EMPTY offline
  // and under the CSP (ion-icon would try to fetch the SVG).
  addIcons(ION_ICONS);
  // Before the router's first navigation (its web-only gate reads it) and before the first paint.
  bootSurface({ surface: options.surface });
  bootTapsAndOverlays(document);
  // A select says its chosen option, and is heard by its name, in the language just chosen, not in the one it was
  // painted in.
  repaintSelectsWhenTheirWordsChange(document);

  const i18n = createShellI18n({
    locale: options.session.value?.language ?? document.documentElement.lang,
    messages: options.messages,
  });
  const app = createApp(AppRoot);
  const session = provideSession(options.session, options.status, { app });
  const screens = options.routes.filter((route) => route.meta?.background !== true && route.meta?.topbar !== true);
  const backgrounds = options.routes.filter((route) => route.meta?.background === true).map(routePiece);
  const topbars = options.routes.filter((route) => route.meta?.topbar === true).map(routePiece);
  const router = createShellRouter(screens, {
    session,
    loginPath: options.loginPath,
    history: options.history,
    home: options.home,
  });
  app.use(IonicVue, ionicConfig(window)).use(router).use(i18n);
  provideShellConfig(
    {
      homePath: options.homePath,
      supportHref: options.supportHref,
      home: options.home,
      sidebar: options.sidebar,
      chrome: options.chrome,
      actionNotices: options.actionNotices,
      backgrounds: backgrounds.length > 0 ? backgrounds : undefined,
      topbars: topbars.length > 0 ? topbars : undefined,
    },
    app,
  );
  provideUserMenu(options.userMenu, app);

  // The language is the person's (`base.session.me.language`): follow it live, and keep
  // `<html lang>` in step (screen readers, and the select-dialog hook reads it).
  watch(
    () => options.session.value?.language,
    (language) => {
      if (!language) return;
      const locale = shellLocale(language);
      i18n.global.locale.value = locale;
      document.documentElement.lang = locale;
    },
    { immediate: true },
  );

  bootTheme({ contrast: options.contrast });
  return { app, router };
}

/** Ionic's settings. On a phone or a tablet the app fits above the on-screen keyboard, and Ionic's guess of the keyboard
 *  stays out. */
function ionicConfig(win: Window): { mode: 'ios'; swipeBackEnabled: false; scrollAssist?: false } {
  const keyboard = opensAKeyboardOnScreen(win);
  if (keyboard) fitTheAppAboveTheKeyboard(win);
  return { mode: 'ios', swipeBackEnabled: false, ...(keyboard ? { scrollAssist: false as const } : {}) };
}

/** How every tap and every Ionic overlay of the page behaves, before the first paint. */
function bootTapsAndOverlays(page: Document): void {
  // A tap on an ion-button turned off reaches its handler until Ionic paints it: `:disabled="pending"` is enough.
  stopClicksOnDisabledButtons(page);
  // A tablet's repeated tap never reaches what the first tap put under the finger (a sheet that shrank, a list that moved).
  stopGhostClicks(page);
  // A dialog Ionic is closing still takes taps while it slides away: a tablet's repeated tap never reaches it.
  stopClicksOnClosingOverlays(page);
  openPopoversWhereTheyFit(page);
}

/** The piece of a route that is no screen: its component, loaded on demand when it is a loader (`() => import(…)`). */
function routePiece(route: RouteRecordRaw): Component {
  const component = (route as { component?: unknown }).component;
  if (typeof component === 'function' && !('setup' in component) && !('render' in component)) {
    return defineAsyncComponent(component as () => Promise<Component>);
  }
  return component as Component;
}
