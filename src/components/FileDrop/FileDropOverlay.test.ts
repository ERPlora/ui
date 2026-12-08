// FileDropOverlay: what an element shows over all of it while files are dragged over it, never by colour alone.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { ionIconSrc } from '../../shell/icons';
import FileDropOverlay from './FileDropOverlay.vue';
import * as barrel from './index';

const HERE = dirname(fileURLToPath(import.meta.url));

describe('FileDropOverlay', () => {
  it('says what to do, with the upload icon, and what is taken', () => {
    const wrapper = mount(FileDropOverlay, { props: { heading: 'Drop the files here', hint: 'PDF or images', testid: 'list-drop' } });
    const overlay = wrapper.get('[data-testid="list-drop"]');
    expect(overlay.get('ion-icon').attributes('aria-hidden')).toBe('true');
    expect((overlay.get('ion-icon').element as HTMLElement & { icon?: string }).icon).toBe(ionIconSrc('cloud-upload-outline'));
    expect(overlay.get('strong').text()).toBe('Drop the files here');
    expect(overlay.get('.file-drop__hint').text()).toBe('PDF or images');
  });

  it('says only what to do when there is nothing more to add', () => {
    const wrapper = mount(FileDropOverlay, { props: { heading: 'Drop the files here' } });
    expect(wrapper.find('.file-drop__hint').exists()).toBe(false);
  });

  it('covers its element with a frame that lets every pointer through, its notice kept in sight while the list scrolls', () => {
    const css = readFileSync(join(HERE, 'FileDropOverlay.vue'), 'utf8');
    expect(css).toMatch(/\.file-drop \{[^}]*position: absolute;[^}]*inset: 0;[^}]*pointer-events: none;/s);
    expect(css).toMatch(/border: 2px dashed/);
    expect(css).toMatch(/\.file-drop__notice \{[^}]*position: sticky;/s);
  });

  it('is exported with its composable', () => {
    expect(Object.keys(barrel).sort()).toEqual(['FileDropOverlay', 'useFileDrop']);
  });
});
