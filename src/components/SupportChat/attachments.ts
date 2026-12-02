// The files of a message. The limits are the server's: a mail of 25 MB is the most nearly every mailbox takes, and its
// encoding swells a file by a third. The thread shows the types the server gives to be shown; it gives the rest only as a
// download.

export const MAX_FILES = 5;
export const MAX_BYTES = 20 * 1024 * 1024;

export type AttachmentKind = 'image' | 'video' | 'file';

const IMAGES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const VIDEOS = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

export function attachmentKind(contentType: string): AttachmentKind {
  const type = contentType.toLowerCase();
  if (IMAGES.has(type)) return 'image';
  return VIDEOS.has(type) ? 'video' : 'file';
}

/** Why a file did not go in the message, and which one. */
export interface Refusal {
  key: 'tooMany' | 'tooLarge';
  name: string;
}

/** Of the files picked, the ones that fit beside those the message already carries, and why the first other did not. */
export function takeFiles(picked: readonly File[], held: readonly File[]): { taken: File[]; refusal: Refusal | null } {
  const taken: File[] = [];
  let refusal: Refusal | null = null;
  let bytes = held.reduce((sum, file) => sum + file.size, 0);
  for (const file of picked) {
    if (held.length + taken.length >= MAX_FILES) {
      refusal ??= { key: 'tooMany', name: file.name };
    } else if (bytes + file.size > MAX_BYTES) {
      refusal ??= { key: 'tooLarge', name: file.name };
    } else {
      taken.push(file);
      bytes += file.size;
    }
  }
  return { taken, refusal };
}
