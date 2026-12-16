// The short notice next to a public form or chat: the page's own sentence about who uses the person's details, then the
// link to the privacy policy, underlined so it is told apart from the text by more than its colour.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { componentCss, declaration } from '../__tests__/themeContrast';
import * as components from '../index';
import PrivacyNotice from './PrivacyNotice.vue';

type TauriWindow = { __TAURI__?: { core?: { invoke?: (cmd: string, args?: unknown) => Promise<unknown> } } };

const POLICY = 'https://salon-aurora.erplora.com/p/salon-aurora/privacy';
const TEXT = 'Your details will be used by Salón Aurora to answer you. Read the';
const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'PrivacyNotice.vue'));

function notice(attrs: Record<string, unknown> = {}) {
  const wrapper = mount(PrivacyNotice, {
    props: { text: TEXT, linkLabel: 'privacy policy', href: POLICY, testid: 'privacy' },
    attrs,
  });
  return { wrapper, paragraph: () => wrapper.get('[data-testid="privacy"]'), link: () => wrapper.get('a') };
}

afterEach(() => {
  delete (window as TauriWindow).__TAURI__;
  vi.restoreAllMocks();
});

describe('PrivacyNotice', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.PrivacyNotice).toBe(PrivacyNotice);
  });

  it('says the page sentence and ends it with the link to the policy', () => {
    const { paragraph, link } = notice();

    expect(paragraph().element.tagName).toBe('P');
    expect(paragraph().text()).toBe(`${TEXT} privacy policy.`);
    expect(link().text()).toBe('privacy policy');
  });

  it('opens the policy in a new tab of the browser, without handing it this page', () => {
    const { link } = notice();

    expect(link().attributes('href')).toBe(POLICY);
    expect(link().attributes('target')).toBe('_blank');
    expect(link().attributes('rel')).toBe('noopener noreferrer');
  });

  it('in the installed app hands the policy to the system browser', async () => {
    const invoke = vi.fn().mockResolvedValue(undefined);
    (window as TauriWindow).__TAURI__ = { core: { invoke } };
    const { link } = notice();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    link().element.dispatchEvent(click);

    expect(click.defaultPrevented).toBe(true);
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: POLICY });
  });

  it('in a browser leaves the click to the link', () => {
    const { link } = notice();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    link().element.dispatchEvent(click);

    expect(click.defaultPrevented).toBe(false);
  });

  it('takes the place the page gives it, such as centred under a chat', () => {
    const { paragraph } = notice({ class: 'ion-text-center' });

    expect(paragraph().classes()).toEqual(expect.arrayContaining(['privacy-notice', 'ion-text-center']));
  });

  it('underlines the link, so it is not told apart from the text by its colour alone', () => {
    expect(declaration(css, '.privacy-notice__link', 'text-decoration')).toBe('underline');
    expect(declaration(css, '.privacy-notice', 'margin')).toBe('0');
  });
});
