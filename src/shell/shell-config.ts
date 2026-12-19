import { type App, type Component, computed, type ComputedRef, inject, type InjectionKey } from 'vue';
import { useRoute } from 'vue-router';

import type { DataTableExportRequest } from '../components/DataTable/listTools';
import type { FileSource } from '../components/FilePicker/types';
import type { ActionNoticeSource } from './action-center/types';
import { SESSION_KEY } from './session';
import type { ShellSidebar } from './sidebar';

export interface ShellConfig {
  /** Path of «Home»: the brand link of the menu and «Go to Home» of the 404. */
  homePath: string;
  /** Where the 404 sends someone who asks for help (a `mailto:`); unset: the 404 offers Home only. */
  supportHref?: string;
  /** The shell's Home is on (`createShell({ home: true })`, the hub): «Home» goes first in the menu. */
  home?: boolean;
  /**
   * The hub's side menu (sidebar.ts): the platform's entries instead of the session's menu, the QR in
   * its footer, the rail toggle and «My apps» in the topbar. Unset (the SaaS): the session's menu.
   */
  sidebar?: ShellSidebar;
  /** The project's pieces of the authenticated chrome; unset (the SaaS): none. */
  chrome?: ShellChrome;
  /** The source of the action center, connected once for each person signed in; unset: no bell, card or panel. */
  actionNotices?: () => ActionNoticeSource;
  /**
   * Each app's piece that runs on every screen (a route marked `meta.background`, which is no screen: printing's print
   * host), mounted beside the pane like `chrome.background`; unset: none.
   */
  backgrounds?: Component[];
  /**
   * Each app's piece of the topbar (a route marked `meta.topbar`, which is no screen: the chat's button), mounted like
   * `chrome.topbar`, after it and before the bell; unset: none.
   */
  topbars?: Component[];
}

/**
 * Components of the project that the shell mounts in fixed places of its chrome, only behind the gate of the
 * authenticated chrome (`useChromeVisible`). Each one reads its own data and decides itself when to paint nothing.
 */
export interface ShellChrome {
  /**
   * At the end of the topbar, after «My apps» and before the apps' pieces and the bell (the assistant's button). On a
   * phone, when it does not fit beside the bell, it is listed in the bar's «⋮»: there `useTopbarMenu()` gives the
   * menu, and the piece paints itself as a row with its label and acts through `closeThen`.
   */
  topbar?: Component;
  /** In the side menu's footer, between the QR and the brand (the hub's «Upgrade plan»). */
  sidebarFooter?: Component;
  /**
   * Mounted once beside the pane while a person is signed in, on every screen (its own frame included), and
   * again for the next person; it paints nothing of its own (the hub's device notices).
   */
  background?: Component;
  /**
   * Writes the whole list of a table into a file and saves it («Download» of the toolbar of every table whose `table`
   * has a list query); it resolves once saved. An `ApiError` it rejects with is shown as its message; unset: no «Download».
   */
  exportList?: (request: DataTableExportRequest) => Promise<void>;
  /**
   * The pieces the project mounts in the toolbar of every table whose `table` has a list query, each with `DataTableToolProps`
   * (the hub's «Analyze»). Read inside a `computed`: it may follow the session and return only what the person may use.
   */
  tableTools?: () => readonly Component[];
  /**
   * The project's own places of files every `FilePicker` offers on Android (the hub's files). Read inside a `computed`:
   * it may follow the session and return only what the person may open.
   */
  fileSources?: () => readonly FileSource[];
}

const DEFAULTS: ShellConfig = { homePath: '/' };

export const SHELL_CONFIG_KEY: InjectionKey<ShellConfig> = Symbol('erplora.shell.config');

/** Provides the config app-wide (createShell). Missing or unset fields take the defaults. */
export function provideShellConfig(config: Partial<ShellConfig>, app: App): ShellConfig {
  const set = Object.fromEntries(Object.entries(config).filter(([, value]) => value !== undefined));
  const full = Object.freeze({ ...DEFAULTS, ...set });
  app.provide(SHELL_CONFIG_KEY, full);
  return full;
}

export function useShellConfig(): ShellConfig {
  return inject(SHELL_CONFIG_KEY, DEFAULTS);
}

/**
 * The one gate of the authenticated chrome: the side menu, and the topbar's apps and rail
 * buttons. It exists where a session is REQUIRED (the route's `meta.auth`, the flag the auth gate
 * reads) and PRESENT; a screen that asks for credentials is outside it by construction, and so is one
 * that paints its own frame (`meta.chrome: false`). Without a session provided, it is simply off.
 */
export function useChromeVisible(): ComputedRef<boolean> {
  const session = inject(SESSION_KEY, null);
  const route = useRoute();
  return computed(
    () => (session?.user.value ?? null) !== null && route.meta.auth === true && route.meta.chrome !== false,
  );
}
