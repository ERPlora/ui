import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BRAND_PALETTES } from './brandbook';
import {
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

let dark = false;
let listeners: Array<() => void> = [];

beforeEach(() => {
  dark = false;
  listeners = [];
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('dark') && dark,
    addEventListener: (_: string, cb: () => void) => listeners.push(cb),
    removeEventListener: () => {},
  }));
  window.matchMedia = globalThis.matchMedia;
  resetUserThemePreferences();
  setHubPalette('erplora');
  document.documentElement.className = '';
  document.documentElement.removeAttribute('data-ep-palette');
  document.documentElement.removeAttribute('data-ep-contrast');
  document.documentElement.style.zoom = '';
});

afterEach(() => {
  vi.unstubAllGlobals();
  setThemePersister(undefined);
});

const html = document.documentElement;

describe('mode', () => {
  it('system follows prefers-color-scheme', () => {
    dark = true;
    bootTheme();
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
    expect(isDark.value).toBe(true);
  });

  it('live-follows a prefers-color-scheme change while in system mode', () => {
    bootTheme();
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
    dark = true;
    listeners.forEach((cb) => cb());
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
  });

  it('an explicit mode wins over the system and is not touched by system changes', () => {
    dark = true;
    bootTheme();
    setThemeMode('light');
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
    listeners.forEach((cb) => cb());
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
    setThemeMode('dark');
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
  });

  it('bootTheme clears the legacy localStorage keys', () => {
    const store = new Map([
      ['erplora.theme', 'dark'],
      ['erplora.palette', 'ocean'],
    ]);
    vi.stubGlobal('localStorage', { removeItem: (k: string) => store.delete(k) });
    bootTheme();
    expect([...store.keys()]).toEqual([]);
  });

  it('toggleTheme flips to the opposite of the real state and calls the persister', () => {
    const persist = vi.fn();
    setThemePersister(persist);
    dark = true;
    setThemeMode('system');
    toggleTheme();
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
    expect(persist).toHaveBeenCalledWith('light');
  });
});

describe('chooseThemeMode (the user menu: light, dark, system)', () => {
  it('applies the mode the person chose and hands it to the persister', () => {
    const persist = vi.fn();
    setThemePersister(persist);
    chooseThemeMode('dark');
    expect(themeMode.value).toBe('dark');
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
    chooseThemeMode('system');
    expect(themeMode.value).toBe('system');
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
    expect(persist.mock.calls).toEqual([['dark'], ['system']]);
  });
});

// The brand primary is 3.53:1 with white; `aa` switches primary, success, warning and danger to
// AA solids, which theme-css.test.ts measures.
describe('contrast (brand colours or AA colours)', () => {
  it('has two settings and the brand colours are the default', () => {
    expect(THEME_CONTRASTS).toEqual(['brand', 'aa']);
    expect(DEFAULT_THEME_CONTRAST).toBe('brand');
  });

  it('aa sets data-ep-contrast on <html>; brand removes it', () => {
    setThemeContrast('aa');
    expect(html.getAttribute('data-ep-contrast')).toBe('aa');
    expect(themeContrast.value).toBe('aa');
    setThemeContrast('brand');
    expect(html.hasAttribute('data-ep-contrast')).toBe(false);
    expect(themeContrast.value).toBe('brand');
  });

  it('an unknown setting degrades to the brand colours', () => {
    setThemeContrast('aa');
    setThemeContrast('neon' as never);
    expect(themeContrast.value).toBe('brand');
    expect(html.hasAttribute('data-ep-contrast')).toBe(false);
  });

  it('bootTheme applies the default, or the contrast it is given (createShell({ contrast }))', () => {
    bootTheme();
    expect(html.hasAttribute('data-ep-contrast')).toBe(false);
    bootTheme({ contrast: 'aa' });
    expect(html.getAttribute('data-ep-contrast')).toBe('aa');
  });
});

describe('transparency (the glass of floating surfaces, or the same design opaque)', () => {
  afterEach(() => setThemeTransparency(true));

  it('is on by default: <html> has no ep-opaque class', () => {
    expect(themeTransparency.value).toBe(true);
    expect(html.classList.contains('ep-opaque')).toBe(false);
  });

  it('off puts ep-opaque on <html>; on takes it away, and the other classes stay', () => {
    html.classList.add('ion-palette-dark');
    setThemeTransparency(false);
    expect(themeTransparency.value).toBe(false);
    expect(html.classList.contains('ep-opaque')).toBe(true);
    setThemeTransparency(true);
    expect(themeTransparency.value).toBe(true);
    expect(html.classList.contains('ep-opaque')).toBe(false);
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
  });

  it('a sign-out turns it back on, so the next person does not inherit the choice', () => {
    setThemeTransparency(false);
    resetUserThemePreferences();
    expect(themeTransparency.value).toBe(true);
    expect(html.classList.contains('ep-opaque')).toBe(false);
  });
});

describe('interface scale', () => {
  const SIZE_KEY = 'erplora.device.interface-size';
  let device: Map<string, string>;

  beforeEach(() => {
    device = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => device.get(key) ?? null,
      setItem: (key: string, value: string) => void device.set(key, value),
      removeItem: (key: string) => void device.delete(key),
    });
    setThemeScale(100);
  });

  it('offers the seven percentages from 60 to 120', () => {
    expect(THEME_SCALES).toEqual([60, 70, 80, 90, 100, 110, 120]);
  });

  it.each(THEME_SCALES)('applies %s%% to the whole document', (scale) => {
    setThemeScale(scale);
    expect(themeScale.value).toBe(scale);
    expect(html.style.zoom).toBe(`${scale}%`);
  });

  it('an unknown scale falls back to 100', () => {
    setThemeScale(120);
    setThemeScale(125 as never);
    expect(themeScale.value).toBe(100);
    expect(html.style.zoom).toBe('100%');
  });

  it('the size chosen is remembered on this device', () => {
    expect(setThemeScale(60)).toBe(true);
    expect(device.get(SIZE_KEY)).toBe('60');
  });

  it('a device that does not keep it still paints it and says so', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    });
    expect(setThemeScale(70)).toBe(false);
    expect(html.style.zoom).toBe('70%');
  });

  it('bootTheme paints the size this device remembers', () => {
    device.set(SIZE_KEY, '70');
    html.style.zoom = '';
    bootTheme();
    expect(themeScale.value).toBe(70);
    expect(html.style.zoom).toBe('70%');
  });

  it('bootTheme on a device that remembers nothing, or a size it does not offer, paints 100', () => {
    setThemeScale(110);
    device.clear();
    bootTheme();
    expect(html.style.zoom).toBe('100%');
    device.set(SIZE_KEY, '65');
    bootTheme();
    expect(themeScale.value).toBe(100);
  });

  it('the person who leaves takes neither their appearance nor the size of the device with them', () => {
    setThemeScale(120);
    resetUserThemePreferences();
    expect(themeScale.value).toBe(120);
    expect(html.style.zoom).toBe('120%');
  });

  it("applyUserThemePreferences paints the person's mode and palette and keeps the device's size", () => {
    setThemeScale(80);
    applyUserThemePreferences('dark', 'forest', 'ocean');
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
    expect(html.getAttribute('data-ep-palette')).toBe('forest');
    expect(themeScale.value).toBe(80);
    expect(html.style.zoom).toBe('80%');
  });
});

describe('palette', () => {
  it('exposes the brand palettes of theme/palettes.css', () => {
    expect(THEME_PALETTES).toEqual(['erplora', 'terracotta', 'corporate', 'minimal', 'forest', 'ocean', 'violet']);
  });

  it('the default palette removes data-ep-palette, any other sets it', () => {
    setHubPalette('ocean');
    expect(html.getAttribute('data-ep-palette')).toBe('ocean');
    setHubPalette('erplora');
    expect(html.hasAttribute('data-ep-palette')).toBe(false);
  });

  it('a personal override beats the hub palette; clearing it falls back', () => {
    setHubPalette('forest');
    setLocalPalette('violet');
    expect(themePalette.value).toBe('violet');
    expect(hasLocalPalette.value).toBe(true);
    setLocalPalette('');
    expect(themePalette.value).toBe('forest');
    expect(hasLocalPalette.value).toBe(false);
  });

  it('an unknown palette degrades to the default without breaking', () => {
    setHubPalette('from-the-future');
    expect(themePalette.value).toBe('erplora');
  });

  it('applyUserThemePreferences applies mode, palette and the hub palette; null inherits', () => {
    applyUserThemePreferences('dark', 'minimal', 'ocean');
    expect(html.classList.contains('ion-palette-dark')).toBe(true);
    expect(html.getAttribute('data-ep-palette')).toBe('minimal');
    applyUserThemePreferences(null, null);
    expect(html.getAttribute('data-ep-palette')).toBe('ocean');
  });
});

// The server paints the palette into the HTML before the SPA boots (`live/spa.py` reads this cookie
// into `<html data-ep-palette>`): without it, every load flashed the default palette first.
describe('palette cookie (ep_palette)', () => {
  let written: string[];

  beforeEach(() => {
    written = [];
    vi.spyOn(document, 'cookie', 'set').mockImplementation((value: string) => {
      written.push(value);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('remembers the effective palette on every change, for the whole site, for a year', () => {
    setHubPalette('forest');
    expect(written.at(-1)).toBe('ep_palette=forest; path=/; max-age=31536000; SameSite=Lax');
    setLocalPalette('violet');
    expect(written.at(-1)).toBe('ep_palette=violet; path=/; max-age=31536000; SameSite=Lax');
    setLocalPalette('');
    expect(written.at(-1)).toBe('ep_palette=forest; path=/; max-age=31536000; SameSite=Lax');
  });

  it('remembers the default palette too, so an old choice never outlives a reset', () => {
    setHubPalette('ocean');
    setHubPalette('erplora');
    expect(written.at(-1)).toBe('ep_palette=erplora; path=/; max-age=31536000; SameSite=Lax');
  });

  it('bootTheme remembers the palette it paints', () => {
    bootTheme();
    expect(written.at(-1)).toBe('ep_palette=erplora; path=/; max-age=31536000; SameSite=Lax');
  });

  it('is Secure over https', () => {
    vi.stubGlobal('location', { ...window.location, protocol: 'https:' });
    setHubPalette('ocean');
    expect(written.at(-1)).toBe('ep_palette=ocean; path=/; max-age=31536000; SameSite=Lax; Secure');
  });
});

// The server names the status bar's colour in the HTML before the SPA boots (`live/spa.py` reads this cookie with
// ep_palette): an iPhone keeps the colour it finds first, and a tag the SPA adds once running comes too late.
describe('mode cookie (ep_mode)', () => {
  let written: string[];

  beforeEach(() => {
    written = [];
    vi.spyOn(document, 'cookie', 'set').mockImplementation((value: string) => {
      written.push(value);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('remembers the mode the person chose, the system’s too, for the whole site, for a year', () => {
    setThemeMode('dark');
    expect(written.filter((cookie) => cookie.startsWith('ep_mode='))).toEqual(['ep_mode=dark; path=/; max-age=31536000; SameSite=Lax']);
    chooseThemeMode('system');
    expect(written.at(-1)).toBe('ep_mode=system; path=/; max-age=31536000; SameSite=Lax');
  });

  it('is Secure over https', () => {
    vi.stubGlobal('location', { ...window.location, protocol: 'https:' });
    toggleTheme();
    expect(written.filter((cookie) => cookie.startsWith('ep_mode=')).at(-1)).toMatch(/^ep_mode=(light|dark); path=\/; max-age=31536000; SameSite=Lax; Secure$/);
  });
});

// The strip of the hour and the battery over the Hub installed on a phone takes the page's `theme-color`; without one,
// the phone painted it with the manifest's fixed light colour on some loads and the page's on others.
describe('the colour of the device’s status bar (theme-color)', () => {
  const barColour = () => [...document.head.querySelectorAll('meta[name="theme-color"]')].map((meta) => meta.getAttribute('content'));

  beforeEach(() => document.head.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove()));

  it('is the canvas under the topbar of the mode on view, light or dark, in one tag', () => {
    bootTheme();
    expect(barColour()).toEqual(['#f6f7f9']);
    setThemeMode('dark');
    expect(barColour()).toEqual(['#0b0c0e']);
  });

  it('follows the system while the mode is the system’s', () => {
    bootTheme();
    dark = true;
    listeners.forEach((cb) => cb());
    expect(barColour()).toEqual(['#0b0c0e']);
  });

  it('is the canvas of the palette painted, the person’s or the business’s', () => {
    setThemeMode('dark');
    setHubPalette('terracotta');
    expect(barColour()).toEqual(['#0B0A09']);
    setThemeMode('light');
    setLocalPalette('ocean');
    expect(barColour()).toEqual([BRAND_PALETTES.find((palette) => palette.id === 'ocean')?.light.canvas]);
  });

  it('paints every tag the server wrote for the device to choose by its scheme, so none says another mode', () => {
    for (const media of ['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)']) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.media = media;
      meta.content = '#123456';
      document.head.append(meta);
    }
    setThemeMode('light');
    expect(barColour()).toEqual(['#f6f7f9', '#f6f7f9']);
  });

  // The person's preferences arrive after the boot: painting the system's mode in between left the server's tag saying
  // the other colour for a moment, and an installed iPhone kept that one on some loads.
  it('boots in the mode this device painted last, so the tag the server wrote keeps its colour', async () => {
    dark = true;
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#f6f7f9';
    document.head.append(meta);
    vi.spyOn(document, 'cookie', 'get').mockReturnValue('ep_palette=erplora; ep_mode=light');
    vi.resetModules();
    const fresh = await import('./theme');
    vi.restoreAllMocks();
    fresh.bootTheme();
    expect(fresh.themeMode.value).toBe('light');
    expect(barColour()).toEqual(['#f6f7f9']);
    expect(html.classList.contains('ion-palette-dark')).toBe(false);
  });

  it('boots in the system’s mode on a device that remembers none, or one it does not know', async () => {
    for (const cookie of ['', 'ep_mode=sunset', 'not_ep_mode=dark']) {
      vi.spyOn(document, 'cookie', 'get').mockReturnValue(cookie);
      vi.resetModules();
      expect((await import('./theme')).themeMode.value).toBe('system');
      vi.restoreAllMocks();
    }
  });

  it('takes the tag the page already has instead of adding a second one', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#123456';
    document.head.append(meta);
    setThemeMode('dark');
    expect(barColour()).toEqual(['#0b0c0e']);
  });
});
