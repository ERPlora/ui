// ShareDialog: the addresses a page shares, each with its QR to download (a PNG to print, an SVG to scale) and its
// notes. The dialog fetches each QR as the file the API serves and hands it to the page's `save`, which knows whether
// the browser or the installed app keeps it; a QR that does not come is said, never a press that does nothing.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { toastError, toastSuccess } from '../../shell/toast';
import { accessibleName } from '../FormModal/__tests__/form-modal';
import { ionModalStubOf } from '../FormModal/__tests__/ionModalStub';
import * as components from '../index';
import type { ShareTarget } from './index';
import ShareDialog from './ShareDialog.vue';

vi.mock('../../shell/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shell/toast')>()),
  toastError: vi.fn(() => 'toast-id'),
  toastSuccess: vi.fn(() => 'toast-id'),
}));

vi.mock('@ionic/vue', async (importOriginal) => (await import('../FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

const MENU: ShareTarget = {
  testid: 'menu-share',
  url: 'https://pepe.erplora.com/p/pepe/menu',
  label: "The address of the menus' page",
  alt: 'QR code of the menus page',
  qr: { png: '/api/combo/qr?format=png', svg: '/api/combo/qr?format=svg' },
};

const PAGE: ShareTarget = {
  testid: 'website-share',
  url: 'https://pepe.erplora.com/',
  label: "Your website's address",
  alt: 'QR code of your website',
  qr: { png: '/api/website/qr?format=png', svg: '/api/website/qr?format=svg' },
  notes: [
    { testid: 'website-share-not-live', text: 'Your website is not online.', warning: true },
    { testid: 'website-share-signed-in', text: 'On this device you are signed in.' },
  ],
};

const CATALOG: ShareTarget = {
  testid: 'website-share-catalog',
  url: 'https://pepe.erplora.com/#catalog',
  label: "Your catalog's address",
  alt: 'QR code of your catalog',
  qr: { png: '/api/website/qr?format=png&target=catalog', svg: '/api/website/qr?format=svg&target=catalog' },
};

const mounted: VueWrapper[] = [];

function dialog(props: Record<string, unknown> = {}, locale = 'en'): VueWrapper {
  const save = vi.fn(async () => true);
  const wrapper = mount(ShareDialog, {
    props: { open: true, targets: [MENU], save, ...props },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

/** The hub's answer to a QR's address: the image, as an attachment with its name. */
function servesTheQr(named = true): ReturnType<typeof vi.fn> {
  const fetch = vi.fn(async (url: string) => {
    const format = new globalThis.URL(url, 'https://pepe.erplora.com').searchParams.get('format');
    const type = format === 'png' ? 'image/png' : 'image/svg+xml';
    const headers: Record<string, string> = { 'Content-Type': type };
    if (named) headers['Content-Disposition'] = `attachment; filename="menu-qr-pepe.${format}"`;
    return new Response(format === 'png' ? new Uint8Array([0x89, 0x50]) : '<svg/>', { headers });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function clipboard(writeText: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const saveOf = (w: VueWrapper) => (w.props() as { save: ReturnType<typeof vi.fn> }).save;

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(toastSuccess).mockClear();
  vi.mocked(toastError).mockClear();
});

describe('ShareDialog', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.ShareDialog).toBe(ShareDialog);
  });

  it('shows the label, the address, the QR and its two downloads', async () => {
    const wrapper = dialog();
    await settle();
    expect(wrapper.get('[data-testid="menu-share-label"]').text()).toBe(MENU.label);
    expect(wrapper.get('[data-testid="menu-share-url"]').text()).toBe(MENU.url);
    const qr = wrapper.get('[data-testid="menu-share-qr"]');
    expect(qr.attributes('src')).toBe(MENU.qr.svg);
    expect(qr.attributes('alt')).toBe(MENU.alt);
    // «Copy link» is its icon alone beside the address; the two downloads keep their words: the format tells them apart.
    const copy = wrapper.get('[data-testid="menu-share-copy"]');
    expect(copy.text()).toBe('');
    expect([accessibleName(copy.element as HTMLElement), copy.attributes('title')]).toEqual(['Copy link', 'Copy link']);
    expect(wrapper.get('[data-testid="menu-share-png"]').text()).toBe('Download PNG');
    expect(wrapper.get('[data-testid="menu-share-svg"]').text()).toBe('Download SVG');
  });

  it('is titled «Share and QR», or the title the page gives it', async () => {
    const plain = dialog();
    const titled = dialog({ title: 'Share your website' });
    await settle();
    expect(plain.get('ion-title > span').text()).toBe('Share and QR');
    expect(titled.get('ion-title > span').text()).toBe('Share your website');
  });

  it('says each note under its address, the warning in its tone', async () => {
    const wrapper = dialog({ targets: [PAGE] });
    await settle();
    const warning = wrapper.get('[data-testid="website-share-not-live"]');
    expect(warning.text()).toBe('Your website is not online.');
    expect(warning.classes()).toContain('ep-share-dialog__note--warning');
    const plain = wrapper.get('[data-testid="website-share-signed-in"]');
    expect(plain.text()).toBe('On this device you are signed in.');
    expect(plain.classes()).not.toContain('ep-share-dialog__note--warning');
  });

  it('each download brings the QR with the session and hands it to the page under its name', async () => {
    const fetch = servesTheQr();
    const wrapper = dialog();
    await settle();
    await wrapper.get('[data-testid="menu-share-png"]').trigger('click');
    await settle();
    await wrapper.get('[data-testid="menu-share-svg"]').trigger('click');
    await settle();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([MENU.qr.png, MENU.qr.svg]);
    expect(fetch.mock.calls.map(([, init]) => (init as RequestInit).headers)).toEqual([
      { Accept: 'image/png' },
      { Accept: 'image/svg+xml' },
    ]);
    const saved = saveOf(wrapper).mock.calls.map(([name, blob]) => [name, (blob as Blob).type]);
    expect(saved).toEqual([
      ['menu-qr-pepe.png', 'image/png'],
      ['menu-qr-pepe.svg', 'image/svg+xml'],
    ]);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('without a name from the server, the format names the file', async () => {
    servesTheQr(false);
    const wrapper = dialog();
    await settle();
    await wrapper.get('[data-testid="menu-share-png"]').trigger('click');
    await settle();
    expect(saveOf(wrapper).mock.calls[0][0]).toBe('qr.png');
  });

  it('a QR that does not come is said, never a press that does nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const wrapper = dialog({}, 'es');
    await settle();
    await wrapper.get('[data-testid="menu-share-svg"]').trigger('click');
    await settle();
    expect(toastError).toHaveBeenCalledWith('No se ha podido descargar el archivo.');
    expect(saveOf(wrapper)).not.toHaveBeenCalled();
  });

  it('an error dressed as a file is not saved either', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"hub_busy"}', { status: 503, headers: { 'Content-Type': 'application/json' } })));
    const wrapper = dialog();
    await settle();
    await wrapper.get('[data-testid="menu-share-png"]').trigger('click');
    await settle();
    expect(toastError).toHaveBeenCalledWith('The file could not be downloaded.');
    expect(saveOf(wrapper)).not.toHaveBeenCalled();
  });

  it('the page’s save says its own refusals; the dialog adds nothing', async () => {
    servesTheQr();
    const wrapper = dialog({ save: vi.fn(async () => false) });
    await settle();
    await wrapper.get('[data-testid="menu-share-png"]').trigger('click');
    await settle();
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('copies the address and says so; when the browser refuses, says how to do it by hand', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);
    const wrapper = dialog();
    await settle();
    await wrapper.get('[data-testid="menu-share-copy"]').trigger('click');
    await settle();
    expect(writeText).toHaveBeenCalledWith(MENU.url);
    expect(toastSuccess).toHaveBeenCalledWith('Link copied');
    writeText.mockRejectedValueOnce(new Error('denied'));
    await wrapper.get('[data-testid="menu-share-copy"]').trigger('click');
    await settle();
    expect(wrapper.get('[data-testid="menu-share-copy-error"]').text()).toContain('copy it by hand');
  });

  it('with two targets, each address and QR is its own', async () => {
    const fetch = servesTheQr();
    const wrapper = dialog({ targets: [PAGE, CATALOG] });
    await settle();
    expect(wrapper.get('[data-testid="website-share-url"]').text()).toBe(PAGE.url);
    expect(wrapper.get('[data-testid="website-share-catalog-url"]').text()).toBe(CATALOG.url);
    expect(wrapper.get('[data-testid="website-share-catalog-qr"]').attributes('src')).toBe(CATALOG.qr.svg);
    await wrapper.get('[data-testid="website-share-catalog-png"]').trigger('click');
    await settle();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([CATALOG.qr.png]);
    expect(saveOf(wrapper)).toHaveBeenCalledTimes(1);
  });

  it('closing it tells the page, by its button or by the backdrop', async () => {
    const wrapper = dialog();
    await settle();
    const close = wrapper.get('[data-testid="share-dialog-close"]');
    expect(close.text()).toBe('');
    expect([accessibleName(close.element as HTMLElement), close.attributes('title')]).toEqual(['Close', 'Close']);
    await close.trigger('click');
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
    ionModalStubOf(wrapper.get('[data-stub="ion-modal"]').element).tapBackdrop();
    await settle();
    expect(wrapper.emitted('update:open')).toEqual([[false], [false]]);
  });

  it('closed, it shows nothing', () => {
    const wrapper = dialog({ open: false });
    expect(wrapper.find('[data-testid="menu-share-url"]').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const wrapper = dialog({}, 'es');
    await settle();
    expect(wrapper.get('ion-title').text()).toBe('Compartir y QR');
    expect(accessibleName(wrapper.get('[data-testid="share-dialog-close"]').element as HTMLElement)).toBe('Cerrar');
    expect(wrapper.get('[data-testid="menu-share-png"]').text()).toBe('Descargar PNG');
    expect(wrapper.get('[data-testid="menu-share-svg"]').text()).toBe('Descargar SVG');
  });
});
