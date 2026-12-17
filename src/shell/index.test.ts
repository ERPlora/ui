import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import * as shell from './index';

describe('shell barrel', () => {
  it('exports what the entry point needs', () => {
    for (const name of [
      'patchIonicOnDefine',
      'bootIonicFillMode',
      'bootIonicSelectInterface',
      'bootIonicSelectText',
      'setSelectTextTranslator',
      'installTrustedTypesPolicy',
      'ION_ICONS',
      'ionIconSrc',
      'resolveIcon',
      'HubIcon',
      'bootTheme',
      'toggleTheme',
      'toastError',
      'toastSuccess',
      'toastInfo',
      'toastWarning',
      'toast',
      'dismissToast',
      'setThemeTransparency',
      'themeTransparency',
      'vNativeAria',
    ]) {
      expect(shell, name).toHaveProperty(name);
    }
  });

  it('no longer exports the Web Components registration nor the runtime icon generator', () => {
    for (const name of [
      'registerOutfitkit',
      'registerOutfitkitIonicDeps',
      'bootActionFeedback',
      'iconRegistry',
      'resolveIconAsync',
      'ICON_SETS',
      'buildIconSvg',
      'ICON_CSS',
    ]) {
      expect(shell, name).not.toHaveProperty(name);
    }
  });

  it('exports the shell: createShell, router, session, config, i18n and the page layout', () => {
    for (const name of [
      'createShell',
      'createShellRouter',
      'createAuthGate',
      'NOT_FOUND_ROUTE',
      'createShellSession',
      'provideSession',
      'useSession',
      'sessionReady',
      'SESSION_KEY',
      'provideShellConfig',
      'useShellConfig',
      'createShellI18n',
      'shellLocale',
      'AppPage',
      'AppTopbar',
    ]) {
      expect(shell, name).toHaveProperty(name);
    }
  });

  it('exports the surfaces, web-only, footer tabbar, user menu and the contrast switch', () => {
    for (const name of [
      'SURFACES',
      'IN_APP_CLASS',
      'detectSurface',
      'applySurface',
      'bootSurface',
      'useSurface',
      'vWebOnly',
      'WebOnly',
      'NOT_IN_APP_ROUTE',
      'webOnlyGate',
      'bindTabbar',
      'bindTabbarPeek',
      'provideUserMenu',
      'useUserMenu',
      'USER_MENU_KEY',
      'chooseThemeMode',
      'setThemeContrast',
      'themeContrast',
      'THEME_CONTRASTS',
      'DEFAULT_THEME_CONTRAST',
      'toastSuccess',
    ]) {
      expect(shell, name).toHaveProperty(name);
    }
  });

  it("exports the device's notices, so a project tells its live rows on the installed app", () => {
    expect(shell.useDeviceNotices).toBeTypeOf('function');
    expect(shell.createNoticeDoor).toBeTypeOf('function');
    expect(shell.TOLD_KEY).toBe('erplora.notices.told');
    expect(shell.askToNotify).toBeTypeOf('function');
  });

  it('exports the listening with the screen off, so the sign-out stops it', () => {
    expect(shell.stopNoticeListening).toBeTypeOf('function');
    expect(shell.createNoticeListening).toBeTypeOf('function');
    expect(shell.KEEP_LISTENING_COMMAND).toBe('plugin:erplora-android|keep_listening');
    expect(shell.isOlderAppRefusal('Command keep_listening not found')).toBe(true);
  });

  it('exports the action center, so the shell connects its source and the components read it', () => {
    expect(shell.connectActionCenter).toBeTypeOf('function');
    expect(shell.useActionCenter().open.value).toBe(false);
    expect(shell.useQuietActionNotices).toBeTypeOf('function');
    // The bell, the card and the panel are the shell's, mounted once by `createShell({ actionNotices })`.
    for (const name of ['ActionBell', 'ActionArrival', 'ActionPanel', 'ActionFeatured', 'ActionRow', 'ActionLayer']) {
      expect(shell, name).not.toHaveProperty(name);
    }
  });

  it('exports the print host, so an app keeps a device set up to print draining the queue', () => {
    expect(shell.usePrintHost).toBeTypeOf('function');
    expect(shell.createPrintHost).toBeTypeOf('function');
    expect(shell.createDevicePrinter).toBeTypeOf('function');
    expect(shell.printChannelUrl({ protocol: 'https:', host: 'a.erplora.com' })).toBe('wss://a.erplora.com/ws/print');
  });

  it("exports the apps of «My apps», so a project's Home paints the same list as the launcher", () => {
    expect(shell.useMyApps).toBeTypeOf('function');
    expect(shell.iconName('people')).toBe('ion:people');
    expect(shell.iconName('mdi:account')).toBe('mdi:account');
  });

  it("exports the bar's phone menu, so a project's piece of the bar paints itself as a row of «⋮»", () => {
    expect(shell.useTopbarMenu).toBeTypeOf('function');
  });

  it("exports the hold of a screen's unsaved changes, so a form of a project's own asks before its screen is left, and whether a screen holds any", () => {
    expect(shell.useUnsavedScreen).toBeTypeOf('function');
    expect(shell.unsavedOn).toBeTypeOf('function');
  });

  it('exports the Home route and the Hub logout for the user menu', () => {
    for (const name of ['HOME_ROUTE', 'logout']) {
      expect(shell, name).toHaveProperty(name);
    }
  });

  it("exports the way out of the app, so a project's own link to erplora.com opens like the user menu's", () => {
    expect(shell.openExternalLink).toBeTypeOf('function');
    expect(shell.OPEN_EXTERNAL_COMMAND).toBe('open_external_url');
  });

  it('paints an icon of any registered set in ion-icon through ionIconSrc (the SaaS account pages use lucide)', () => {
    expect(shell.ionIconSrc('lucide:arrow-left')).toMatch(/^data:image\/svg\+xml;utf8,<svg /);
  });

  it('imports the boot hooks before any module that loads @ionic/vue', () => {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.ts'), 'utf8');
    const firstIonicUser = Math.min(
      ...["'./createShell'", "'./AppPage.vue'", "'./router'"].map((m) => source.indexOf(m)),
    );
    for (const hook of ['ionic-fill', 'ionic-select-text', 'ionic-select-interface', 'ionic-labels']) {
      const at = source.indexOf(`import './boot/${hook}.boot';`);
      expect(at, hook).toBeGreaterThan(-1);
      expect(at, hook).toBeLessThan(firstIonicUser);
    }
  });
});
