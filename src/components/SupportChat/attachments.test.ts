import { describe, expect, it } from 'vitest';

import { attachmentKind, MAX_BYTES, MAX_FILES, takeFiles } from './attachments';

const MB = 1024 * 1024;

function file(name: string, size: number): File {
  const made = new File(['x'], name);
  Object.defineProperty(made, 'size', { value: size });
  return made;
}

describe('attachmentKind', () => {
  it.each([
    ['image/png', 'image'],
    ['image/jpeg', 'image'],
    ['image/webp', 'image'],
    ['image/gif', 'image'],
    ['video/mp4', 'video'],
    ['video/webm', 'video'],
    ['video/quicktime', 'video'],
    ['IMAGE/PNG', 'image'],
  ])('%s is shown in the thread as an %s', (type, kind) => {
    expect(attachmentKind(type)).toBe(kind);
  });

  // An SVG carries code and a browser cannot show a HEIC or an AVI: the server gives them only as a download.
  it.each(['image/svg+xml', 'image/heic', 'video/x-msvideo', 'application/pdf', 'text/html', ''])('%s is a file to download', (type) => {
    expect(attachmentKind(type)).toBe('file');
  });
});

describe('takeFiles', () => {
  it('a message carries up to 5 files and 20 MB', () => {
    expect([MAX_FILES, MAX_BYTES]).toEqual([5, 20 * MB]);
  });

  it('takes what fits beside what the message already carries', () => {
    const picked = [file('a.png', MB), file('b.pdf', 2 * MB)];
    expect(takeFiles(picked, [file('held.mov', 17 * MB)])).toEqual({ taken: picked, refusal: null });
  });

  it('refuses what passes 20 MB in all, by its name, and takes the rest', () => {
    const small = file('photo.png', MB);
    const result = takeFiles([file('video.mov', 19 * MB), small], [file('held.mov', 2 * MB)]);
    expect(result).toEqual({ taken: [small], refusal: { key: 'tooLarge', name: 'video.mov' } });
  });

  it('counts together the files picked at once', () => {
    const picked = [file('a.mov', 12 * MB), file('b.mov', 12 * MB)];
    expect(takeFiles(picked, [])).toEqual({ taken: picked.slice(0, 1), refusal: { key: 'tooLarge', name: 'b.mov' } });
  });

  it('refuses the sixth file', () => {
    const picked = [1, 2, 3].map((n) => file(`${n}.png`, 10));
    const held = [4, 5, 6].map((n) => file(`${n}.png`, 10));
    expect(takeFiles(picked, held)).toEqual({ taken: picked.slice(0, 2), refusal: { key: 'tooMany', name: '3.png' } });
  });
});
