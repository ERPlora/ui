// A button that downloads a file stays on while it brings the file and saves it, so a tablet's repeated tap downloaded
// it twice: two files in Downloads and two notices. A tap whose page starts bringing or saving a file says it started an
// action (`fetchFile` does, and so does the page's own save), and its quick repeat on the same button is one tap, as on
// a button that turns off. Through the library's piece that brings a file, `fetchFile`, too.
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { type Component } from 'vue';

import { DOUBLE_TAP_MS } from '../../components/DataTable/useDoubleTapShield';
import SupportChat from '../../components/SupportChat/SupportChat.vue';
import { fetchFile } from '../../sdk/download';
import { createShellI18n } from '../i18n';
import { guardedPage, settle, tap } from './__tests__/guarded-page';
import { tapStartedAnAction } from './ionic-disabled-click';

vi.mock('@ionic/vue', async (importOriginal) =>
  (await import('../../components/FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal),
);

const mounted = guardedPage();

/** A button, an `ion-button` by default, that never turns itself off, whose handler runs `onTap` and counts its taps. */
function button(onTap: () => void, tag = 'ion-button'): { host: HTMLElement; taps: () => number } {
  const host = document.createElement(tag);
  document.body.append(host);
  let count = 0;
  host.addEventListener('click', () => {
    count += 1;
    onTap();
  });
  return { host, taps: () => count };
}

describe('a tap whose page says it started an action, its button left on', () => {
  it('its repeat within a double tap is one tap; a tap after a double tap is its own', () => {
    const download = button(tapStartedAnAction);

    tap(download.host, 1000);
    tap(download.host, 1150);
    expect(download.taps()).toBe(1);

    tap(download.host, 1000 + DOUBLE_TAP_MS);
    expect(download.taps()).toBe(2);
  });

  it('said once the file came, after the tap, the repeat the busy page attends after that is still one tap', async () => {
    const download = button(() => void Promise.resolve().then(tapStartedAnAction));

    tap(download.host, 1000);
    await settle();
    tap(download.host, 1150);
    expect(download.taps()).toBe(1);
  });

  it('a tap on another button right after is its own', () => {
    const png = button(tapStartedAnAction);
    const svg = button(tapStartedAnAction);

    tap(png.host, 1000);
    tap(svg.host, 1150);
    expect([png.taps(), svg.taps()]).toEqual([1, 1]);
  });

  it('a button whose page says nothing takes every tap, as a till tile does', () => {
    const tile = button(() => undefined);

    tap(tile.host, 1000);
    tap(tile.host, 1150);
    expect(tile.taps()).toBe(2);
  });
});

/** The hub's answer to a QR's address: the PNG, as an attachment with its name. */
function servesTheQr(): ReturnType<typeof vi.fn> {
  const fetch = vi.fn(async () =>
    new Response(new Uint8Array([0x89, 0x50]), {
      headers: { 'Content-Type': 'image/png', 'Content-Disposition': 'attachment; filename="website-qr-pepe.png"' },
    }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('the library piece that brings a file: fetchFile', () => {
  it('a double tap on a download button, which stays on, brings and saves the file once', async () => {
    const fetch = servesTheQr();
    const save = vi.fn<(name: string, blob: Blob) => Promise<boolean>>(async () => true);
    const png = button(() => {
      void fetchFile('/api/website/qr?format=png', 'image/png').then(({ name, blob }) => save(name, blob));
    });

    tap(png.host, 1000);
    await settle();
    tap(png.host, 1150);
    await settle();
    expect(fetch).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledExactlyOnceWith('website-qr-pepe.png', expect.any(Blob));

    tap(png.host, 1000 + DOUBLE_TAP_MS);
    await settle();
    expect(save).toHaveBeenCalledTimes(2);
  });
});

describe('a file of a message, which is a link or a plain button and no ion-button', () => {
  it('a double tap on a file of SupportChat, saved by its page, is one tap; a tap after a double tap is its own', async () => {
    const save = vi.fn((_attachment: unknown, event: MouseEvent) => {
      event.preventDefault();
      tapStartedAnAction();
    });
    const attachment = { id: 'a1', name: 'invoice.pdf', content_type: 'application/pdf', size: 2048 };
    const wrapper = mount(SupportChat as Component, {
      props: {
        messages: [{ id: 'm1', author: 'support', author_name: 'Marta', body: 'Here', created_at: '2026-12-16T10:00:00Z', attachments: [attachment] }],
        supportEmail: 'help@example.com',
        attachmentUrl: () => '/file',
        send: async () => undefined,
        onOpenAttachment: save,
      },
      attachTo: document.body,
      global: { plugins: [createShellI18n({ locale: 'en' })] },
    });
    mounted.push(wrapper);
    await settle();
    const name = wrapper.get('[data-testid="support-chat-file"] .support-chat-message__file-name').element;

    tap(name, 1000);
    tap(name, 1150);
    expect(save).toHaveBeenCalledOnce();

    tap(name, 1000 + DOUBLE_TAP_MS);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('the click a page makes on its own link to save the file does not end the double tap', () => {
    const link = document.createElement('a');
    document.body.append(link);
    const file = button(() => {
      tapStartedAnAction();
      link.click();
    }, 'button');

    tap(file.host, 1000);
    tap(file.host, 1150);
    expect(file.taps()).toBe(1);
  });

  it('a plain button whose page says nothing takes every tap, also when it turns off for a moment', async () => {
    const tile = button(() => undefined, 'button');

    tap(tile.host, 1000);
    (tile.host as HTMLButtonElement).disabled = true;
    await settle();
    (tile.host as HTMLButtonElement).disabled = false;
    tap(tile.host, 1150);
    expect(tile.taps()).toBe(2);
  });
});
