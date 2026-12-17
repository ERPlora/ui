// PaperModal: a paper shown in a window before it is printed or downloaded (a sale's receipt, a table's QR card): no
// header, the paper on a light background, a floating ✕ that is its icon alone, and the page's buttons in the footer.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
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

  it('closes when Ionic dismisses it on its own', async () => {
    const wrapper = paperModal();
    await settle();
    ionModalStubOf(modal()).dismiss('backdrop');
    await settle();
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('is as wide as a receipt, or as an A4 sheet when it holds one', async () => {
    paperModal();
    await settle();
    expect(modal().classList.contains('ep-paper-modal--sheet')).toBe(false);
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    paperModal({ sheet: true });
    await settle();
    expect(modal().classList.contains('ep-paper-modal--sheet')).toBe(true);
  });

  // In Chrome on a tablet or a phone, `100vh` also counts the screen under the address bar: a window capped by it was
  // taller than the page, with its ✕ and its buttons cut off.
  it('is never taller than the page it opens on', () => {
    const rules = [...source.matchAll(/ion-modal\.ep-paper-modal(?:--sheet)?\s*\{([^}]*)\}/g)].map((rule) => rule[1]);
    expect(rules.map((rule) => /--height:\s*min\((\d+px),\s*100%\);/.exec(rule)?.[1])).toEqual(['720px', '900px']);
    expect(rules.join('')).not.toMatch(/\d+[ds]?vh/);
  });

  it('holds nothing while it is closed', async () => {
    paperModal({ open: false });
    await settle();
    expect(document.querySelector('[data-testid="the-paper"]')).toBeNull();
  });
});
