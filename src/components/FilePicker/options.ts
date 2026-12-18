import { takesImages } from './accept';
import type { FilePickerOption, FileSource } from './types';

/** Where the picker runs: Android (in Chrome or in the app), and whether inside the installed app. */
export interface PickerPlace {
  android: boolean;
  installedApp: boolean;
}

const DEVICE: FilePickerOption = { kind: 'device' };

/**
 * What the sheet offers a field, in order. Away from Android, and for a field that opens the camera itself, only the
 * device's own picker, as a plain file field. The camera needs a field that takes images and Chrome: the app's web view
 * opens the photos instead.
 */
export function pickerOptions(field: { accept: string; capture?: string }, place: PickerPlace, sources: readonly FileSource[]): FilePickerOption[] {
  if (field.capture || !place.android) return [DEVICE];
  const images = takesImages(field.accept);
  const camera: FilePickerOption[] = images && !place.installedApp ? [{ kind: 'camera' }] : [];
  const photos: FilePickerOption[] = images ? [{ kind: 'photos' }] : [];
  return [...camera, ...photos, ...sources.map((source): FilePickerOption => ({ kind: 'source', source })), DEVICE];
}
