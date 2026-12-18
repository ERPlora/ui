// The file rules of ImageUpload: the names a person reads for an `accept` list and the size limit in words; whether a
// file matches the list is `acceptsFile`, of the file picker.
import { acceptEntries } from '../FilePicker/accept';

/** The names people know the usual formats by (MIME subtype or extension → name). */
const KNOWN: Readonly<Record<string, string>> = {
  jpeg: 'JPEG',
  jpg: 'JPEG',
  png: 'PNG',
  webp: 'WebP',
  'svg+xml': 'SVG',
  svg: 'SVG',
  gif: 'GIF',
  avif: 'AVIF',
};

/** The formats of `accept` as a person reads them, once each; `[]` when a family (`image/*`) or
 *  nothing is listed, since then no list of names says what goes. */
export function acceptedTypeNames(accept: string): string[] {
  const list = acceptEntries(accept);
  if (!list.length || list.some((entry) => entry.endsWith('/*'))) return [];
  const names = list.map((entry) => {
    const key = entry.startsWith('.') ? entry.slice(1) : entry.slice(entry.indexOf('/') + 1);
    return KNOWN[key] ?? key.toUpperCase();
  });
  return [...new Set(names)];
}

/** «JPEG, PNG, or WebP» in the page's language. */
export function formatTypeList(names: string[], locale: string): string {
  return new Intl.ListFormat(locale, { style: 'long', type: 'disjunction' }).format(names);
}

const KIB = 1024;
const MIB = 1024 * KIB;

/** A size limit in words: megabytes from 1 MiB, kilobytes below (one decimal at most). */
export function formatFileSize(bytes: number, locale: string): string {
  const [value, unit] = bytes >= MIB ? [bytes / MIB, 'megabyte'] : [bytes / KIB, 'kilobyte'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 1 }).format(value);
}
