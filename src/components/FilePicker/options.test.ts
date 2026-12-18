import { describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';

import { pickerOptions } from './options';
import type { FileSource } from './types';

const HUB: FileSource = { id: 'hub', label: 'Hub files', icon: 'ion:folder-outline', window: defineComponent({}) };
const CHROME = { android: true, installedApp: false };
const APP = { android: true, installedApp: true };
const DESKTOP = { android: false, installedApp: false };

const kinds = (options: ReturnType<typeof pickerOptions>) => options.map((option) => (option.kind === 'source' ? option.source.id : option.kind));

describe('pickerOptions', () => {
  it('offers the camera, the photos, the project sources and the device files for a field that takes any file', () => {
    expect(kinds(pickerOptions({ accept: '' }, CHROME, [HUB]))).toEqual(['camera', 'photos', 'hub', 'device']);
  });

  it('offers the same four for a field of images only', () => {
    expect(kinds(pickerOptions({ accept: 'image/jpeg,image/png' }, CHROME, [HUB]))).toEqual(['camera', 'photos', 'hub', 'device']);
  });

  it('offers no camera nor photos for a field that takes no image', () => {
    expect(kinds(pickerOptions({ accept: '.csv,.xlsx' }, CHROME, [HUB]))).toEqual(['hub', 'device']);
    expect(kinds(pickerOptions({ accept: 'video/mp4' }, CHROME, [HUB]))).toEqual(['hub', 'device']);
  });

  it('offers no camera inside the installed app, whose web view opens the photos for it', () => {
    expect(kinds(pickerOptions({ accept: 'image/*' }, APP, [HUB]))).toEqual(['photos', 'hub', 'device']);
  });

  it('offers only the device files away from Android, as a plain file field does', () => {
    expect(kinds(pickerOptions({ accept: '' }, DESKTOP, [HUB]))).toEqual(['device']);
  });

  it('offers only the device files for a camera field, which opens the camera itself', () => {
    expect(kinds(pickerOptions({ accept: 'image/*', capture: 'environment' }, CHROME, [HUB]))).toEqual(['device']);
  });

  it('offers the device files alone when nothing else applies', () => {
    expect(kinds(pickerOptions({ accept: '.p12,.pfx' }, CHROME, []))).toEqual(['device']);
  });
});
