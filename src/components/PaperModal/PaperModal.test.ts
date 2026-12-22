// PaperModal: a paper shown in a window before it is printed or downloaded (a sale's receipt, a table's QR card): no
// header, the paper on a light background, a floating ✕ that is its icon alone, and the page's buttons in the footer.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { CopyLinkButton } from '../CopyLinkButton';
import { accessibleName } from '../FormModal/__tests__/form-modal';
import { ionModalStubOf } from '../FormModal/__tests__/ionModalStub';
import * as components from '../index';
import PaperModal from './PaperModal.vue';
import source from './PaperModal.vue?raw';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

const mounted: VueWrapper[] = [];

function paperModal(props: Record<string, unknown> = {}, locale = 'en'): VueWrapper {
  const wrapper = mount(PaperModal, {
    props: { open: true, label: 'QR of table 4', testid: 'qr-window', ...props },
    slots: { default: '<p data-testid="the-paper">Table 4</p>', footer: '<button data-testid="the-print">Print</button>' },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  mounted.push(wrapper);
  return wrapper;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) await nextTick();
}

const modal = () => document.querySelector('[data-testid="qr-window-modal"]') as HTMLElement;
const close = () => document.querySelector('[data-testid="qr-window-close"]') as HTMLElement;

/** What the window's own styles ask of it to be as wide as an A4 sheet. */
const SHEET = /(ion-modal\.ep-paper-modal\S+)\s*\{[^}]*210mm/.exec(source)![1].replace('ion-modal', '');

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
});

describe('PaperModal', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.PaperModal).toBe(PaperModal);
  });

  it('shows the paper and the footer the page gives it, named by its label', async () => {
    paperModal();
    await settle();
    expect(modal().getAttribute('aria-label')).toBe('QR of table 4');
    expect(modal().querySelector('.ep-paper-modal__paper [data-testid="the-paper"]')?.textContent).toBe('Table 4');
    expect(modal().querySelector('ion-footer [data-testid="the-print"]')).not.toBeNull();
    expect(modal().querySelector('ion-header')).toBeNull();
  });

  it('closes from its ✕, which is its icon alone, named in the person\'s language', async () => {
    const wrapper = paperModal({}, 'es');
    await settle();
    expect(close().textContent?.trim()).toBe('');
    expect([accessibleName(close()), close().getAttribute('title')]).toEqual(['Cerrar', 'Cerrar']);
    close().click();
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });

  // A paper opened over its list at an address of its own (a sale's receipt in Sales) can be sent: «Copy link» sits
  // beside the ✕, its icon alone too. A paper with no address of its own (right after charging) has only the ✕.
  it('with `copyLink`, carries «Copy link» before its ✕, its icon alone, named in the person\'s language', async () => {
    const wrapper = paperModal({ copyLink: true }, 'es');
    await settle();
    const corner = [...modal().querySelectorAll<HTMLElement>('ion-button[slot="fixed"], [slot="fixed"] ion-button')];
    expect(corner.map((button) => [accessibleName(button), button.getAttribute('title'), button.textContent?.trim()])).toEqual([
      ['Copiar enlace', 'Copiar enlace', ''],
      ['Cerrar', 'Cerrar', ''],
    ]);
    expect(wrapper.getComponent(CopyLinkButton).attributes('data-testid')).toBe('qr-window-copy-link');
  });

  it('without it, only its ✕', async () => {
    const wrapper = paperModal();
    await settle();
    expect(wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    expect(close()).not.toBeNull();
  });

  it('closes when Ionic dismisses it on its own', async () => {
    const wrapper = paperModal();
    await settle();
    ionModalStubOf(modal()).dismiss('backdrop');
    await settle();
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('is as wide as a receipt, or as an A4 sheet when it holds one', async () => {
    const wrapper = paperModal();
    await settle();
    expect(modal().matches(SHEET)).toBe(false);
    await wrapper.setProps({ sheet: true });
    expect(modal().matches(SHEET)).toBe(true);
    await wrapper.setProps({ sheet: false });
    expect(modal().matches(SHEET)).toBe(false);
  });

  // Ionic hides a dismissed modal with a class of its own on the element, and Vue writes the whole `class` attribute
  // again when a bound class changes: a page that changed the paper's width as the window closed left the dismissed
  // window over the screen, taking every touch.
  it('stays hidden when its paper changes width after Ionic dismissed it', async () => {
    const wrapper = paperModal();
    await settle();
    modal().classList.add('overlay-hidden');
    await wrapper.setProps({ open: false, sheet: true });
    expect(modal().matches(SHEET)).toBe(true);
    expect(modal().classList.contains('overlay-hidden')).toBe(true);
    await wrapper.setProps({ sheet: false });
    expect(modal().classList.contains('overlay-hidden')).toBe(true);
  });

  // In Chrome on a tablet or a phone, `100vh` also counts the screen under the address bar: a window capped by it was
  // taller than the page, with its ✕ and its buttons cut off.
  it('is never taller than the page it opens on', () => {
    const rules = [...source.matchAll(/ion-modal\.ep-paper-modal(?:\[data-sheet\])?\s*\{([^}]*)\}/g)].map((rule) => rule[1]);
    expect(rules.map((rule) => /--height:\s*min\((\d+px),\s*100%\);/.exec(rule)?.[1])).toEqual(['720px', '900px']);
    expect(rules.join('')).not.toMatch(/\d+[ds]?vh/);
  });

  // The six buttons of a QR card asked for 350px in one row that never broke: on a phone the last one left the screen.
  it('lays its buttons in one row, each as wide as the others, and three to a row on a phone with no room for six', () => {
    const [row, phone] = [...source.matchAll(/ion-modal\.ep-paper-modal \.ep-paper-modal__actions\s*\{([^}]*)\}/g)].map((rule) => rule[1]);
    expect(row).toMatch(/grid-auto-columns:\s*1fr;\s*grid-auto-flow:\s*column;/);
    expect(source).toMatch(/@media \(max-width: 389px\) \{\s*ion-modal\.ep-paper-modal \.ep-paper-modal__actions/);
    expect(phone).toMatch(/grid-auto-flow:\s*row;\s*grid-template-columns:\s*repeat\(auto-fit, minmax\(88px, 1fr\)\);/);
  });

  it('holds nothing while it is closed', async () => {
    paperModal({ open: false });
    await settle();
    expect(document.querySelector('[data-testid="the-paper"]')).toBeNull();
  });
});
