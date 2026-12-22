import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { createShellI18n } from '../../shell/i18n';
import { SHELL_CONFIG_KEY } from '../../shell/shell-config';
import { applySurface } from '../../shell/surface';
import { toastError } from '../../shell/toast';
import FilePicker from './FilePicker.vue';
import { HISTORY_STEP } from './historyStep';
import type { FileSource } from './types';

const platform = vi.hoisted(() => ({ android: false }));

vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await (await import('../FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal)),
  isPlatform: (name: string) => name === 'android' && platform.android,
}));
vi.mock('../../shell/toast', async (importOriginal) => ({ ...(await importOriginal()), toastError: vi.fn() }));

const PDF = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });

/** The project's own place of files: its window hands over what was chosen there. */
const HubWindow = defineComponent({
  props: { open: Boolean, accept: { type: String, default: '' }, multiple: Boolean },
  emits: ['update:open', 'files'],
  setup(props, { emit }) {
    return () =>
      props.open
        ? h('button', { 'data-testid': 'hub-window', 'data-accept': props.accept, onClick: () => emit('files', [PDF]) }, 'invoice.pdf')
        : null;
  },
});
const HUB: FileSource = { id: 'hub', label: 'Hub files', icon: 'ion:folder-outline', window: HubWindow };

async function mountPicker(props: Record<string, unknown> = {}, sources: FileSource[] = [HUB]) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] });
  await router.push('/mail');
  const wrapper = mount(FilePicker, {
    props: { title: 'Attach', testid: 'mail-file', ...props },
    attachTo: document.body,
    global: {
      plugins: [createShellI18n({ locale: 'en' }), router],
      provide: { [SHELL_CONFIG_KEY]: { homePath: '/', chrome: { fileSources: () => sources } } },
    },
  });
  await settle();
  return { wrapper, router };
}

async function settle(): Promise<void> {
  await nextTick();
  await flushPromises();
}

type Picker = Awaited<ReturnType<typeof mountPicker>>['wrapper'];
const part = (wrapper: Picker, name: string) => wrapper.find(`[data-testid="mail-file-${name}"]`);
const input = (wrapper: Picker, name = '') => wrapper.find(`[data-testid="mail-file${name && `-${name}`}"]`).element as HTMLInputElement;
const sheetOpen = (wrapper: Picker) => part(wrapper, 'option-device').exists();
const open = async (wrapper: Picker) => {
  (wrapper.vm as unknown as { open: () => void }).open();
  await settle();
};

/** What the system picker hands over to a file field: its files, then `change`. */
function pick(field: HTMLInputElement, files: File[]): void {
  Object.defineProperty(field, 'files', { value: files, configurable: true });
  field.dispatchEvent(new Event('change'));
}

let clicked: string[];

beforeEach(() => {
  clicked = [];
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
    clicked.push(this.dataset.testid ?? '');
  });
});

afterEach(() => {
  platform.android = false;
  applySurface('web');
  delete (window as { showOpenFilePicker?: unknown }).showOpenFilePicker;
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('FilePicker on a computer or an iPhone', () => {
  it('opens the device picker straight away, with what the field takes', async () => {
    const { wrapper } = await mountPicker({ accept: '.csv,.xlsx', multiple: true });
    await open(wrapper);
    expect(clicked).toEqual(['mail-file']);
    expect(sheetOpen(wrapper)).toBe(false);
    expect([input(wrapper).accept, input(wrapper).multiple]).toEqual(['.csv,.xlsx', true]);
  });

  it('hands over the files chosen and is ready for the same file again', async () => {
    const { wrapper } = await mountPicker();
    pick(input(wrapper), [PDF]);
    expect(wrapper.emitted('files')).toEqual([[[PDF]]]);
    expect(input(wrapper).value).toBe('');
  });

  it('hands over nothing when the person chose nothing', async () => {
    const { wrapper } = await mountPicker();
    pick(input(wrapper), []);
    expect(wrapper.emitted('files')).toBeUndefined();
  });

  it('does nothing while disabled', async () => {
    const { wrapper } = await mountPicker({ disabled: true });
    await open(wrapper);
    expect(clicked).toEqual([]);
  });

  it('keeps the camera of a camera field on its own input', async () => {
    const { wrapper } = await mountPicker({ accept: 'image/*', capture: 'environment' });
    expect(input(wrapper).getAttribute('capture')).toBe('environment');
  });
});

describe('FilePicker on Android', () => {
  beforeEach(() => {
    platform.android = true;
  });

  it('opens the sheet first, with what the field can take', async () => {
    const { wrapper } = await mountPicker();
    await open(wrapper);
    expect(clicked).toEqual([]);
    expect(['camera', 'photos', 'hub', 'device'].map((key) => part(wrapper, `option-${key}`).exists())).toEqual([true, true, true, true]);
  });

  it('opens the camera and the photos inside the tap on their option', async () => {
    const { wrapper } = await mountPicker();
    await open(wrapper);
    await part(wrapper, 'option-camera').trigger('click');
    expect(clicked).toEqual(['mail-file-camera']);
    expect([input(wrapper, 'camera').accept, input(wrapper, 'camera').getAttribute('capture')]).toEqual(['image/*', 'environment']);
    expect(sheetOpen(wrapper)).toBe(false);
    await open(wrapper);
    await part(wrapper, 'option-photos').trigger('click');
    expect(clicked).toEqual(['mail-file-camera', 'mail-file-photos']);
    expect(input(wrapper, 'photos').accept).toBe('image/*');
  });

  it('offers the camera inside the installed app too, on a field that the app web view opens as the camera', async () => {
    applySurface('mobile');
    const { wrapper } = await mountPicker({ accept: 'image/jpeg,image/png' });
    await open(wrapper);
    expect(['camera', 'photos', 'hub', 'device'].map((key) => part(wrapper, `option-${key}`).exists())).toEqual([true, true, true, true]);
    await part(wrapper, 'option-camera').trigger('click');
    expect(clicked).toEqual(['mail-file-camera']);
    expect([input(wrapper, 'camera').accept, input(wrapper, 'camera').getAttribute('capture')]).toEqual(['image/*', 'environment']);
  });

  it('opens the explorer on every file for the device files of a field that takes photos', async () => {
    const showOpenFilePicker = vi.fn(() => Promise.resolve([{ getFile: () => Promise.resolve(PDF) }]));
    Object.assign(window, { showOpenFilePicker });
    const { wrapper } = await mountPicker({ multiple: true });
    await open(wrapper);
    await part(wrapper, 'option-device').trigger('click');
    await settle();
    expect(showOpenFilePicker).toHaveBeenCalledWith({ multiple: true });
    expect(clicked).toEqual([]);
    expect(wrapper.emitted('files')).toEqual([[[PDF]]]);
  });

  it('says so when the explorer cannot give the file', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    Object.assign(window, { showOpenFilePicker: vi.fn(() => Promise.reject(new DOMException('No', 'NotReadableError'))) });
    const { wrapper } = await mountPicker();
    await open(wrapper);
    await part(wrapper, 'option-device').trigger('click');
    await settle();
    expect(toastError).toHaveBeenCalledWith('The file could not be opened. Try again.');
    expect(warn).toHaveBeenCalled();
    expect(wrapper.emitted('files')).toBeUndefined();
  });

  it('uses the file field where the browser has no explorer of its own', async () => {
    const { wrapper } = await mountPicker();
    await open(wrapper);
    await part(wrapper, 'option-device').trigger('click');
    expect(clicked).toEqual(['mail-file']);
  });

  it('offers only the project files and the device files to a field without images, whose field opens the explorer', async () => {
    Object.assign(window, { showOpenFilePicker: vi.fn() });
    const { wrapper } = await mountPicker({ accept: '.csv,.xlsx' });
    await open(wrapper);
    expect(['camera', 'photos', 'hub', 'device'].map((key) => part(wrapper, `option-${key}`).exists())).toEqual([false, false, true, true]);
    await part(wrapper, 'option-device').trigger('click');
    expect(clicked).toEqual(['mail-file']);
  });

  it('opens the only option there is without a sheet', async () => {
    const { wrapper } = await mountPicker({ accept: '.p12,.pfx' }, []);
    await open(wrapper);
    expect(clicked).toEqual(['mail-file']);
    expect(sheetOpen(wrapper)).toBe(false);
  });

  it('leaves out the project files where the screen says so', async () => {
    const { wrapper } = await mountPicker({ appSources: false });
    await open(wrapper);
    expect(part(wrapper, 'option-hub').exists()).toBe(false);
  });

  it('opens the project window with what the field takes and hands over what is chosen there', async () => {
    const { wrapper } = await mountPicker({ accept: 'application/pdf,image/*' });
    await open(wrapper);
    await part(wrapper, 'option-hub').trigger('click');
    await settle();
    const window = wrapper.find('[data-testid="hub-window"]');
    expect(window.attributes('data-accept')).toBe('application/pdf,image/*');
    expect(sheetOpen(wrapper)).toBe(false);
    await window.trigger('click');
    expect(wrapper.emitted('files')).toEqual([[[PDF]]]);
  });

  it('is a step of the history while it is open, which Back closes', async () => {
    const { wrapper, router } = await mountPicker();
    await open(wrapper);
    expect(router.currentRoute.value.query[HISTORY_STEP]).toBe('1');
    router.back();
    await settle();
    expect(sheetOpen(wrapper)).toBe(false);
    expect(router.currentRoute.value.fullPath).toBe('/mail');
  });
});
