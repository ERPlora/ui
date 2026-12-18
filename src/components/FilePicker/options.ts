import { takesImages } from './accept';
import type { FilePickerOption, FileSource } from './types';

const DEVICE: FilePickerOption = { kind: 'device' };

/**
 * What the sheet offers a field, in order. Away from Android, and for a field that opens the camera itself, only the
 * device's own picker, as a plain file field. The camera and the photos need a field that takes images.
 */
export function pickerOptions(field: { accept: string; capture?: string }, android: boolean, sources: readonly FileSource[]): FilePickerOption[] {
  if (field.capture || !android) return [DEVICE];
  const images = takesImages(field.accept);
  const media: FilePickerOption[] = images ? [{ kind: 'camera' }, { kind: 'photos' }] : [];
  return [...media, ...sources.map((source): FilePickerOption => ({ kind: 'source', source })), DEVICE];
}
