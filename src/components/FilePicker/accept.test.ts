// The `accept` list of a file field (the syntax of `<input type="file" accept>`): whether a file matches it, and
// whether the field lets photos or other media in.
import { describe, expect, it } from 'vitest';

import { acceptsFile, takesImages, takesMedia } from './accept';

const file = (name: string, type: string) => ({ name, type });

describe('acceptsFile', () => {
  it('takes exactly the MIME types listed, in any case and with spaces around', () => {
    const accept = 'image/jpeg, image/PNG ,image/webp';
    expect(acceptsFile(file('a.jpg', 'image/jpeg'), accept)).toBe(true);
    expect(acceptsFile(file('a.png', 'image/png'), accept)).toBe(true);
    expect(acceptsFile(file('a.webp', 'IMAGE/WEBP'), accept)).toBe(true);
    expect(acceptsFile(file('a.gif', 'image/gif'), accept)).toBe(false);
    expect(acceptsFile(file('a.pdf', 'application/pdf'), accept)).toBe(false);
    expect(acceptsFile(file('a', ''), accept)).toBe(false);
  });

  it('a `type/*` entry takes the whole family', () => {
    expect(acceptsFile(file('a.gif', 'image/gif'), 'image/*')).toBe(true);
    expect(acceptsFile(file('a.mp4', 'video/mp4'), 'image/*')).toBe(false);
  });

  it('an extension entry looks at the file name, in any case', () => {
    expect(acceptsFile(file('Logo.PNG', ''), '.png')).toBe(true);
    expect(acceptsFile(file('logo.png.exe', ''), '.png')).toBe(false);
  });

  it('an empty list takes any file', () => {
    expect(acceptsFile(file('a.bin', 'application/octet-stream'), '')).toBe(true);
    expect(acceptsFile(file('a.bin', 'application/octet-stream'), ' , ')).toBe(true);
  });
});

describe('takesImages', () => {
  it('is true for any file and for a list with an image type', () => {
    expect(takesImages('')).toBe(true);
    expect(takesImages('image/*')).toBe(true);
    expect(takesImages('image/jpeg,image/png')).toBe(true);
    expect(takesImages('application/pdf, IMAGE/*')).toBe(true);
  });

  it('is false for a list without images', () => {
    expect(takesImages('.csv,.xlsx')).toBe(false);
    expect(takesImages('.p12,.pfx')).toBe(false);
    expect(takesImages('video/mp4')).toBe(false);
    expect(takesImages('application/pdf')).toBe(false);
  });
});

describe('takesMedia', () => {
  it('is true for any file and for a list with an image, a video or a sound', () => {
    expect(takesMedia('')).toBe(true);
    expect(takesMedia('image/*')).toBe(true);
    expect(takesMedia('video/mp4')).toBe(true);
    expect(takesMedia('audio/mpeg')).toBe(true);
    expect(takesMedia('application/pdf,image/*')).toBe(true);
  });

  it('is false for a list of documents only', () => {
    expect(takesMedia('.csv,.xlsx')).toBe(false);
    expect(takesMedia('.pdf,application/pdf')).toBe(false);
    expect(takesMedia('.p12,.pfx')).toBe(false);
  });
});
