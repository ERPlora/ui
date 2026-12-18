import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import FilePickerSheet from './FilePickerSheet.vue';
import type { FilePickerOption } from './types';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

const HUB: FilePickerOption = {
  kind: 'source',
  source: { id: 'hub', label: 'Hub files', icon: 'ion:folder-outline', window: defineComponent({}) },
};
const ALL: FilePickerOption[] = [{ kind: 'camera' }, { kind: 'photos' }, HUB, { kind: 'device' }];

async function mountSheet(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const wrapper = mount(FilePickerSheet, {
    props: { open: true, title: 'Attach', options: ALL, testid: 'mail', ...props },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  await nextTick();
  return wrapper;
}

type Sheet = Awaited<ReturnType<typeof mountSheet>>;
const part = (wrapper: Sheet, name: string) => wrapper.find(`[data-testid="mail-${name}"]`);
/** The words of each row, read from its markup: Ionic hides an `ion-label`'s text from `.text()` inside an `ion-item`. */
const words = (wrapper: Sheet) => wrapper.findAll('ion-item').map((item) => item.html().replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());

afterEach(() => {
  document.body.replaceChildren();
});

describe('FilePickerSheet', () => {
  it('offers each option with its icon and its words, in order, and Cancel last', async () => {
    const wrapper = await mountSheet();
    expect(words(wrapper)).toEqual([
      'Take photo',
      'Photos',
      'Hub files',
      'Device files Opens full screen. Use Back to return without choosing.',
      'Cancel',
    ]);
    expect(wrapper.findAll('ion-item').map((item) => item.findAll('ion-icon').length)).toEqual([1, 1, 1, 1, 1]);
  });

  it('says them in Spanish', async () => {
    const wrapper = await mountSheet({}, 'es');
    expect(words(wrapper)).toEqual([
      'Hacer foto',
      'Fotos',
      'Hub files',
      'Archivos del dispositivo Se abre a pantalla completa. Para volver sin elegir, usa Atrás.',
      'Cancelar',
    ]);
  });

  it('says under the device files, inside its name, how to come back from Android\'s explorer, which has no button for it', async () => {
    const wrapper = await mountSheet();
    const hint = part(wrapper, 'option-device').find('.file-picker-sheet__hint');
    expect(hint.exists() && hint.element.closest('ion-label') !== null).toBe(true);
    expect(wrapper.findAll('.file-picker-sheet__hint')).toHaveLength(1);
  });

  it('is a dialog named by the title of the field', async () => {
    const wrapper = await mountSheet();
    const sheet = part(wrapper, 'sheet').element;
    const title = document.getElementById(sheet.getAttribute('aria-labelledby') ?? '');
    expect(title?.textContent?.trim()).toBe('Attach');
  });

  it('hands the option over the moment it is tapped, inside the tap', async () => {
    const wrapper = await mountSheet();
    await part(wrapper, 'option-photos').trigger('click');
    await part(wrapper, 'option-hub').trigger('click');
    expect(wrapper.emitted('choose')).toEqual([[{ kind: 'photos' }], [HUB]]);
  });

  it('closes with Cancel', async () => {
    const wrapper = await mountSheet();
    await part(wrapper, 'cancel').trigger('click');
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
    expect(wrapper.emitted('choose')).toBeUndefined();
  });

  it('closes when Ionic dismisses it (a tap outside, Back)', async () => {
    const { ionModalStubOf } = await import('../FormModal/__tests__/ionModalStub');
    const wrapper = await mountSheet();
    await ionModalStubOf(part(wrapper, 'sheet').element).tapBackdrop();
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });
});
