// Google's notice of reCAPTCHA Enterprise under every form whose submit carries its token: the badge Google paints is
// hidden, which its terms allow only with this text where the person is. Showing it also loads Google's script, so it
// watches the page before the submit and the token comes at once. Nothing without a site key (reCAPTCHA off).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import * as root from '../../index';
import { resetRecaptcha } from '../../sdk/recaptcha';
import { createShellI18n } from '../../shell/i18n';
import * as components from '../index';
import * as entry from './index';
import RecaptchaNotice from './RecaptchaNotice.vue';

const SFC = join(dirname(fileURLToPath(import.meta.url)), 'RecaptchaNotice.vue');

const mounted: VueWrapper[] = [];

function mountNotice(siteKey: string, locale = 'en'): VueWrapper {
  const wrapper = mount(RecaptchaNotice, { props: { siteKey }, global: { plugins: [createShellI18n({ locale })] } });
  mounted.push(wrapper);
  return wrapper;
}

/** What the page would insert in its head, kept out of happy-dom (it would fetch Google). */
function inserted(): Node[] {
  const nodes: Node[] = [];
  vi.spyOn(document.head, 'append').mockImplementation((...given) => {
    nodes.push(...(given as Node[]));
  });
  return nodes;
}

const scriptsOf = (nodes: Node[]) => nodes.filter((node): node is HTMLScriptElement => node instanceof HTMLScriptElement);
const stylesOf = (nodes: Node[]) => nodes.filter((node): node is HTMLStyleElement => node instanceof HTMLStyleElement);
const readyGrecaptcha = () =>
  vi.stubGlobal('grecaptcha', { enterprise: { ready: (callback: () => void) => callback(), execute: vi.fn() } });

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  resetRecaptcha();
  document.head.querySelectorAll('style[data-recaptcha-badge]').forEach((style) => style.remove());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RecaptchaNotice: what it says', () => {
  it('says the form is protected by reCAPTCHA, with Google’s privacy policy and terms in a new tab', () => {
    readyGrecaptcha();
    const notice = mountNotice('site-key').get('[data-testid="recaptcha-notice"]');

    expect(notice.text()).toBe('This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service apply.');
    expect(notice.findAll('a').map((a) => [a.attributes('href'), a.text(), a.attributes('target'), a.attributes('rel')])).toEqual([
      ['https://policies.google.com/privacy', 'Privacy Policy', '_blank', 'noopener'],
      ['https://policies.google.com/terms', 'Terms of Service', '_blank', 'noopener'],
    ]);
  });

  it('speaks Spanish', () => {
    readyGrecaptcha();
    const notice = mountNotice('site-key', 'es').get('[data-testid="recaptcha-notice"]');

    expect(notice.text()).toBe(
      'Este sitio está protegido por reCAPTCHA y se aplican la Política de Privacidad y las Condiciones del Servicio de Google.',
    );
    expect(notice.findAll('a').map((a) => [a.attributes('href'), a.text()])).toEqual([
      ['https://policies.google.com/privacy', 'Política de Privacidad'],
      ['https://policies.google.com/terms', 'Condiciones del Servicio'],
    ]);
  });
});

describe('RecaptchaNotice: Google’s script', () => {
  it('loads Google’s script with the site key as it shows', () => {
    const nodes = inserted();

    mountNotice('site-key');

    expect(scriptsOf(nodes).map((script) => script.src)).toEqual(['https://www.google.com/recaptcha/enterprise.js?render=site-key']);
  });

  it('hides Google’s badge only with Google’s script: no CSS of it in the component', () => {
    const nodes = inserted();

    mountNotice('site-key');

    expect(stylesOf(nodes).map((style) => style.textContent)).toEqual(['.grecaptcha-badge { visibility: hidden; }']);
    expect(readFileSync(SFC, 'utf8')).not.toContain('grecaptcha-badge');
  });

  it('shows and loads nothing when reCAPTCHA is off', () => {
    const nodes = inserted();

    const wrapper = mountNotice('');

    expect(wrapper.find('[data-testid="recaptcha-notice"]').exists()).toBe(false);
    expect(nodes).toEqual([]);
  });

  it('shows and loads Google’s script when the site key arrives after the page', async () => {
    const nodes = inserted();
    const wrapper = mountNotice('');

    await wrapper.setProps({ siteKey: 'site-key' });
    await nextTick();

    expect(wrapper.find('[data-testid="recaptcha-notice"]').exists()).toBe(true);
    expect(scriptsOf(nodes)).toHaveLength(1);
  });

  it('says so in the console when Google’s script does not load', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const nodes = inserted();

    mountNotice('site-key');
    scriptsOf(nodes)[0].onerror?.(new Event('error'));

    await vi.waitFor(() => expect(error).toHaveBeenCalledWith('reCAPTCHA: the script did not load', expect.any(Error)));
  });
});

describe('RecaptchaNotice: where it is imported from', () => {
  it('is exported from @erplora/ui/components and the package root', () => {
    expect(entry.RecaptchaNotice).toBe(RecaptchaNotice);
    expect(components.RecaptchaNotice).toBe(RecaptchaNotice);
    expect(root.RecaptchaNotice).toBe(RecaptchaNotice);
  });
});
