// The file rules of ImageUpload: the names a person reads for an `accept` list (the same syntax as
// `<input type="file" accept>`) and the size limit in words.
import { describe, expect, it } from 'vitest';

import { acceptedTypeNames, formatFileSize, formatTypeList } from './files';

describe('acceptedTypeNames', () => {
  it('names the usual image formats the way people know them, once each', () => {
    expect(acceptedTypeNames('image/jpeg,image/png,image/webp')).toEqual(['JPEG', 'PNG', 'WebP']);
    expect(acceptedTypeNames('image/jpeg,.jpg,.jpeg,image/svg+xml,image/gif,.avif')).toEqual(['JPEG', 'SVG', 'GIF', 'AVIF']);
  });

  it('any other type by its subtype or extension, in capitals', () => {
    expect(acceptedTypeNames('image/heic,.tiff')).toEqual(['HEIC', 'TIFF']);
  });

  it('a family or an empty list has no names: anything of it goes', () => {
    expect(acceptedTypeNames('image/*')).toEqual([]);
    expect(acceptedTypeNames('image/png,image/*')).toEqual([]);
    expect(acceptedTypeNames('')).toEqual([]);
  });
});

describe('formatTypeList', () => {
  it('joins the names as «one or the other», in the language of the page', () => {
    expect(formatTypeList(['JPEG', 'PNG', 'WebP'], 'en')).toBe('JPEG, PNG, or WebP');
    expect(formatTypeList(['JPEG', 'PNG', 'WebP'], 'es-ES')).toBe('JPEG, PNG o WebP');
    expect(formatTypeList(['PNG'], 'es')).toBe('PNG');
  });
});

describe('formatFileSize', () => {
  it('megabytes from 1 MiB, kilobytes below, in the language of the page', () => {
    expect(formatFileSize(5 * 1024 * 1024, 'en')).toBe('5 MB');
    expect(formatFileSize(1.5 * 1024 * 1024, 'en')).toBe('1.5 MB');
    expect(formatFileSize(1.5 * 1024 * 1024, 'es')).toBe('1,5 MB');
    expect(formatFileSize(300 * 1024, 'en')).toBe('300 kB');
    expect(formatFileSize(512, 'en')).toBe('0.5 kB');
  });
});
