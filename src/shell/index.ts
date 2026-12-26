// The `boot/*.boot.ts` side-effect modules hook Ionic's elements, before or after `@ionic/vue` registers them: a bundle
// with several entries may run Ionic first, whatever the order here.
import './boot/ionic-select-text.boot';
import './boot/ionic-select-interface.boot';
import './boot/ionic-labels.boot';

export { patchIonicOnDefine } from './boot/ionic-registry-hook';
export type { CustomElementPatch } from './boot/ionic-registry-hook';
export { bootIonicSelectInterface, SELECT_INTERFACE_CONTROLS } from './boot/ionic-select-interface';
export { tapStartedAnAction } from './boot/ionic-disabled-click';
export {
  bootIonicSelectText,
  defaultSelectText,
  SELECT_TEXT_CONTROLS,
  setSelectTextTranslator,
} from './boot/ionic-select-text';
export type { SelectTextProp, SelectTextResolver } from './boot/ionic-select-text';
export { installTrustedTypesPolicy } from './boot/trusted-types.boot';
export { ION_ICONS, ionIconSrc, resolveIcon } from './icons';
export { BRAND_BLUE, BRAND_PALETTES, BRAND_PALETTE_IDS } from './brandbook';
export type { BrandPalette, BrandPaletteId, BrandPaletteMode } from './brandbook';
export { readDeviceSetting, writeDeviceSetting } from './device-settings';
export {
  applyUserThemePreferences,
  bootTheme,
  chooseThemeMode,
  DEFAULT_THEME_CONTRAST,
  hasLocalPalette,
  isDark,
  resetUserThemePreferences,
  setHubPalette,
  setLocalPalette,
  setThemeContrast,
  setThemeMode,
  setThemePersister,
  setThemeScale,
  setThemeTransparency,
  THEME_CONTRASTS,
  THEME_PALETTES,
  THEME_SCALES,
  themeContrast,
  themeMode,
  themePalette,
  themeScale,
  themeTransparency,
  toggleTheme,
} from './theme';
export type { ThemeContrast, ThemeMode, ThemePalette, ThemeScale } from './theme';
export {
  dismissToast,
  toast,
  toastError,
  toastInfo,
  toastSuccess,
  toastWarning,
} from './toast';
export type { ToastAction, ToastOptions, ToastPosition, ToastTone } from './toast-store';
export { createShell } from './createShell';
export type { CreateShellOptions } from './createShell';
export { createAuthGate, createShellRouter, HOME_ROUTE, NOT_FOUND_ROUTE, NOT_IN_APP_ROUTE, webOnlyGate } from './router';
export type { ShellRouterOptions } from './router';
export { screenTitle } from './screen-title';
export { isViewLoadError, reloadAfresh } from './view-load';
export { createShellSession, logout, provideSession, SESSION_KEY, sessionReady, useSession } from './session';
export type {
  SessionApp,
  SessionMe,
  SessionMenuItem,
  SessionMenuSection,
  SessionStatus,
  SessionUser,
  ShellSession,
} from './session';
export { bootNoticeTaps, createNoticeDoor, stopNoticeListening, TOLD_KEY, useDeviceNotices } from './device-notices';
export type { DeviceNotice, NoticeDoor, NoticeDoorDeps } from './device-notices';
export { isOlderAppRefusal, nativeBridge, NOT_THE_LINKED_HUB } from './native-bridge';
export type { NativeBridge } from './native-bridge';
export { createNoticeListening, KEEP_LISTENING_COMMAND, NOTICE_LISTENING_COPY_KEYS } from './notice-listening';
export type { NoticeListening, NoticeListeningDeps } from './notice-listening';
export {
  ANDROID_NOTIFICATIONS,
  askNoticesAgain,
  askToNotify,
  noticesAllowed,
  openAppSettings,
  PRIMER_ANSWERED_KEY,
} from './notice-permission';
export type { AskToNotifyDeps } from './notice-permission';
export { Chime, CHIME_TONES } from './chime';
export type { ChimeOptions, ChimeTone } from './chime';
export { createDevicePrinter } from './device-printer';
export type { DevicePrinterDeps } from './device-printer';
export { createPrintHost, printChannelUrl, usePrintHost } from './print-host';
export type { PrintHost, PrintHostDeps, UsePrintHostOptions } from './print-host';
export { connectActionCenter, useActionCenter, useQuietActionNotices } from './action-center/center';
export type { ActionCenter } from './action-center/center';
export type { NoticeActionSlot } from './action-center/actions';
export type { ArrivalHold } from './action-center/arrivals';
export type {
  ActionNotice,
  ActionNoticeSource,
  NoticeAction,
  NoticeDestination,
  NoticeDue,
  NoticeSeverity,
} from './action-center/types';
export { iconName, useMyApps } from './my-apps';
export { vNativeAria } from './native-aria';
export type { NativeAria } from './native-aria';
export { OPEN_EXTERNAL_COMMAND, openExternalLink } from './open-external';
export type { MyApp } from './my-apps';
export { provideShellConfig, SHELL_CONFIG_KEY, useShellConfig } from './shell-config';
export type { ShellChrome, ShellConfig } from './shell-config';
export type { ShellSidebar, ShellSidebarItem } from './sidebar';
export { applySurface, bootSurface, detectSurface, IN_APP_CLASS, isSurface, SURFACES, useSurface, vWebOnly } from './surface';
export type { Surface, SurfaceState, SurfaceWindow } from './surface';
export { bindTabbar, syncTabbarOverflow, tabbarOverflow } from './tabbar';
export type { ShellTab, TabbarOverflow } from './tabbar';
export { bindTabbarPeek } from './tabbar-peek';
export { useBarFolded } from './bar-folded';
export { useNarrowPage } from './narrow-page';
export { useTopbarMenu } from './topbar-menu';
export type { TopbarMenu } from './topbar-menu';
export { leaveWithoutAsking, useAskBeforeUnload } from './ask-before-unload';
export { unsavedOn, useUnsavedScreen } from './unsaved-screen';
export { askSystemBack, BACK_LAYER_EVENT, type BackFrom, SHELL_BACK_EVENT, type SystemBackOptions, useSystemBack } from './system-back';
export { provideUserMenu, USER_MENU_KEY, useUserMenu } from './user-menu';
export type { ShellUserMenu, ShellUserMenuItem } from './user-menu';
export { createShellI18n, SHELL_LOCALES, shellLocale } from './i18n';
export type { ShellI18n, ShellI18nOptions, ShellLocale } from './i18n';
export { default as AppPage } from './AppPage.vue';
export { default as AppTopbar } from './AppTopbar.vue';
export { default as HubIcon } from './HubIcon.vue';
export { default as TopbarButton } from './TopbarButton.vue';
export { default as WebOnly } from './WebOnly.vue';
