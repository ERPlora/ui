// FileDropOverlay: while files are dragged over the page, the whole screen darkens and blurs as behind a modal, and a
// card in the middle says what to drop: an icon and words, never colour alone.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import { ionIconSrc } from '../../shell/icons';
import FileDropOverlay from './FileDropOverlay.vue';
import * as barrel from './index';

const HERE = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(HERE, 'FileDropOverlay.vue'), 'utf8');
const rule = (selector: string) => css.match(new RegExp(`\\n${selector.replace('.', '\\.')} \\{([^}]*)\\}`))?.[1] ?? '';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('FileDropOverlay', () => {
  it('covers the whole screen, out of the page it is mounted in, and says what to drop in a card', () => {
    const wrapper = mount(FileDropOverlay, {
      props: { heading: 'Drop your invoices here', hint: 'PDF or images', testid: 'list-drop' },
      attachTo: document.body,
    });
    const overlay = document.body.querySelector<HTMLElement>(':scope > [data-testid="list-drop"]');
    expect(overlay).not.toBeNull();
    expect(wrapper.element.contains(overlay)).toBe(false);
    const card = overlay!.querySelector('.file-drop__card');
    expect(card?.getAttribute('role')).toBe('status');
    const icon = card!.querySelector('ion-icon') as HTMLElement & { icon?: string };
    expect([icon.getAttribute('aria-hidden'), icon.icon]).toEqual(['true', ionIconSrc('cloud-upload-outline')]);
    expect(card!.querySelector('strong')?.textContent).toBe('Drop your invoices here');
    expect(card!.querySelector('.file-drop__hint')?.textContent).toBe('PDF or images');
    wrapper.unmount();
    expect(document.body.querySelector('[data-testid="list-drop"]')).toBeNull();
  });

  it('says only what to do when there is nothing more to add', () => {
    mount(FileDropOverlay, { props: { heading: 'Drop the files here' }, attachTo: document.body });
    expect(document.body.querySelector('.file-drop__card strong')?.textContent).toBe('Drop the files here');
    expect(document.body.querySelector('.file-drop__hint')).toBeNull();
  });

  it('darkens and blurs everything, above the side menu and the bar, and lets every pointer through', () => {
    expect(rule('.file-drop')).toMatch(/position: fixed;[\s\S]*inset: 0;/);
    expect(rule('.file-drop')).toMatch(/z-index: \d{5};/);
    expect(rule('.file-drop')).toMatch(/background: var\(--ep-scrim\);/);
    expect(rule('.file-drop')).toMatch(/backdrop-filter: blur\(/);
    expect(rule('.file-drop')).toMatch(/pointer-events: none;/);
  });

  it('lays an opaque card with a highlighted edge in the middle of the screen', () => {
    expect(rule('.file-drop')).toMatch(/place-items: center;/);
    expect(rule('.file-drop__card')).toMatch(/background: var\(--ion-card-background\);/);
    expect(rule('.file-drop__card')).toMatch(/border: 2px dashed var\(--ep-primary-text\);/);
    expect(rule('.file-drop__card')).toMatch(/width: min\(440px, 100%\);/);
  });

  it('is exported with its composable', () => {
    expect(Object.keys(barrel).sort()).toEqual(['FileDropOverlay', 'useFileDrop']);
  });
});
