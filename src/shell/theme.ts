// The mode goes on <html> as Ionic's `ion-palette-dark` class and the palette as the `data-ep-palette`
// attribute, which `live/spa.html` also sets before the SPA boots, so a rename touches both. The palette
// painted last is remembered in the `ep_palette` cookie, which `live/spa.py` reads to paint that
// attribute on the next load (no flash of the default palette); the mode chosen last, in `ep_mode`, which it reads with
// the palette to name the colour of the device's status bar in the HTML.
//
// The palette has two layers: the hub's global one (set by an admin, through `setHubPalette`) and a
// per-user override ('' follows the global one). The person's mode and palette live in the user profile API, and the
// app registers `setThemePersister(fn)` to save the person's mode. The interface size is the device's, whoever uses it.
import { computed, ref } from 'vue';

import { BRAND_PALETTE_IDS, BRAND_PALETTES, type BrandPaletteId } from './brandbook';
import { readDeviceSetting, writeDeviceSetting } from './device-settings';

export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_SCALES = [60, 70, 80, 90, 100, 110, 120] as const;

export type ThemeScale = (typeof THEME_SCALES)[number];

const SCALE_SETTING = 'interface-size';

const _scale = ref<ThemeScale>(100);

export const themeScale = computed<ThemeScale>(() => _scale.value);

function paintScale(scale: number): void {
  _scale.value = (THEME_SCALES as readonly number[]).includes(scale) ? (scale as ThemeScale) : 100;
  if (typeof document !== 'undefined') document.documentElement.style.zoom = `${_scale.value}%`;
}

/** Paints the interface size and remembers it on this device; whether the device kept it. */
export function setThemeScale(scale: number): boolean {
  paintScale(scale);
  return writeDeviceSetting(SCALE_SETTING, String(_scale.value));
}

/** Valid palettes, catalogued in brandbook.ts and painted by theme/palettes.css. */
export const THEME_PALETTES = BRAND_PALETTE_IDS;

export type ThemePalette = BrandPaletteId;

function prefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Cookies the server reads before the SPA boots (`PALETTE_COOKIE` and `MODE_COOKIE` of `live/spa.py`). */
const PALETTE_COOKIE = 'ep_palette';
const MODE_COOKIE = 'ep_mode';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** The mode this device painted last, the one the server named the status bar's colour with: the boot paints it until
 *  the person's preferences arrive, so the server's tag never says the system's colour in between. */
function rememberedMode(): ThemeMode {
  if (typeof document === 'undefined') return 'system';
  const said = new RegExp(`(?:^|; )${MODE_COOKIE}=(light|dark)(?:;|$)`).exec(document.cookie);
  return (said?.[1] as ThemeMode | undefined) ?? 'system';
}

const _mode = ref<ThemeMode>(rememberedMode());
const _systemDark = ref(false);

export const themeMode = computed<ThemeMode>(() => _mode.value);

/** Is the shell painting dark RIGHT NOW (resolving 'system')? */
export const isDark = computed<boolean>(
  () => _mode.value === 'dark' || (_mode.value === 'system' && _systemDark.value),
);

/** Applies the effective mode to <html> (Ionic class). */
function applyMode(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  _systemDark.value = prefersDark();
  const dark = mode === 'dark' || (mode === 'system' && _systemDark.value);
  document.documentElement.classList.toggle('ion-palette-dark', dark);
  paintStatusBar();
}

/** The device paints the strip of the hour and the battery over an installed Hub with the page's `theme-color`: the
 *  canvas under the topbar, in the mode and palette on view. */
function paintStatusBar(): void {
  const palette = BRAND_PALETTES.find((brand) => brand.id === themePalette.value) ?? BRAND_PALETTES[0];
  const metas = [...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
  if (!metas.length) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
    metas.push(meta);
  }
  // The server writes one per scheme while the mode follows the device's: each says the colour on view.
  for (const meta of metas) meta.content = (isDark.value ? palette.dark : palette.light).canvas;
}

/** Sets the mode and remembers it for the server. */
export function setThemeMode(mode: ThemeMode): void {
  _mode.value = mode;
  applyMode(mode);
  remember(MODE_COOKIE, mode);
}

let persister: ((mode: ThemeMode) => void) | undefined;

/** Registers what to do when the user toggles (typically: save it in the profile). */
export function setThemePersister(fn: ((mode: ThemeMode) => void) | undefined): void {
  persister = fn;
}

/** The person chose a mode (the user menu): apply it and hand it to the persister. */
export function chooseThemeMode(mode: ThemeMode): void {
  setThemeMode(mode);
  persister?.(mode);
}

/** Toggles light<->dark (topbar toggle). Resolves 'system' to the opposite of the real state. */
export function toggleTheme(): void {
  _systemDark.value = prefersDark();
  setThemeMode(isDark.value ? 'light' : 'dark');
  persister?.(_mode.value);
}

function isPalette(v: unknown): v is ThemePalette {
  return typeof v === 'string' && (THEME_PALETTES as readonly string[]).includes(v);
}

/** Personal override of the user ('' = no override, follows the hub's global one). */
const _localPalette = ref<ThemePalette | ''>('');
/** GLOBAL palette of the hub (hub settings). */
const _hubPalette = ref<ThemePalette>('erplora');

/** EFFECTIVE palette the shell paints (local override -> hub global -> erplora). */
export const themePalette = computed<ThemePalette>(() => _localPalette.value || _hubPalette.value);

/** Does the user have a personal override (not following the hub's global palette)? */
export const hasLocalPalette = computed<boolean>(() => _localPalette.value !== '');

/** Remembers a choice for the server, site-wide; `Secure` whenever the page is served over https. */
function remember(cookie: string, value: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${cookie}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

/**
 * Applies the effective palette to <html> (the contract of theme/palettes.css):
 * 'erplora' (default) REMOVES the attribute; any other sets it. The default is remembered too, so
 * an old choice never outlives a reset.
 */
function applyPalette(): void {
  if (typeof document === 'undefined') return;
  const p = themePalette.value;
  const root = document.documentElement;
  if (p === 'erplora') root.removeAttribute('data-ep-palette');
  else root.setAttribute('data-ep-palette', p);
  remember(PALETTE_COOKIE, p);
  paintStatusBar();
}

/** Sets (or clears, with '') the personal override in memory. */
export function setLocalPalette(palette: ThemePalette | ''): void {
  _localPalette.value = isPalette(palette) ? palette : '';
  applyPalette();
}

/** Applies the user's row. `null` = inherit from the Hub (or the system for the mode). */
export function applyUserThemePreferences(mode: ThemeMode | null, palette: ThemePalette | null, hubPalette?: string): void {
  if (hubPalette) setHubPalette(hubPalette);
  setThemeMode(mode ?? 'system');
  setLocalPalette(palette ?? '');
}

/** Clears the state on sign-out so it does not leak to the next user. */
export function resetUserThemePreferences(): void {
  applyUserThemePreferences(null, null);
  setThemeTransparency(true);
}

/**
 * Syncs the hub's GLOBAL palette. An unknown value degrades to the default without breaking
 * (defense against settings written by a future version).
 */
export function setHubPalette(palette: string): void {
  _hubPalette.value = isPalette(palette) ? palette : 'erplora';
  applyPalette();
}

/** `brand`: the brand colours of today; `aa`: the AA solids of primary, success, warning and danger. */
export const THEME_CONTRASTS = ['brand', 'aa'] as const;

export type ThemeContrast = (typeof THEME_CONTRASTS)[number];

/** `'aa'` makes the accessible colours the default. */
export const DEFAULT_THEME_CONTRAST: ThemeContrast = 'brand';

const _contrast = ref<ThemeContrast>(DEFAULT_THEME_CONTRAST);

export const themeContrast = computed<ThemeContrast>(() => _contrast.value);

/** Applies the contrast to <html>: `aa` sets `data-ep-contrast="aa"`, `brand` removes it. Unknown → brand. */
export function setThemeContrast(contrast: ThemeContrast): void {
  _contrast.value = (THEME_CONTRASTS as readonly string[]).includes(contrast) ? contrast : 'brand';
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (_contrast.value === 'aa') root.setAttribute('data-ep-contrast', 'aa');
  else root.removeAttribute('data-ep-contrast');
}

const _transparency = ref(true);

/** `true` while floating surfaces are glass (theme/glass.css); `false` paints the same design opaque. */
export const themeTransparency = computed<boolean>(() => _transparency.value);

/** Applies the person's choice to <html>: off sets the `ep-opaque` class, on removes it. */
export function setThemeTransparency(on: boolean): void {
  _transparency.value = on;
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('ep-opaque', !on);
}

/**
 * Boots the theme: applies the mode, the palette, the device's interface scale and the contrast and, in 'system' mode,
 * subscribes to `prefers-color-scheme` changes to reflect them live. Call once at startup (the global palette
 * arrives later, when hub settings resolve).
 */
export function bootTheme(options: { contrast?: ThemeContrast } = {}): void {
  try {
    localStorage.removeItem('erplora.theme');
    localStorage.removeItem('erplora.palette');
  } catch {
    /* storage unavailable: nothing to clean */
  }
  applyMode(_mode.value);
  applyPalette();
  paintScale(Number(readDeviceSetting(SCALE_SETTING) ?? 100));
  setThemeContrast(options.contrast ?? DEFAULT_THEME_CONTRAST);
  if (typeof window !== 'undefined') {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (_mode.value === 'system') applyMode('system');
    });
  }
}
