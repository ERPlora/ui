// The `accept` list of a file field, in the syntax of `<input type="file" accept>`: MIME types, `type/*` families and
// `.ext` extensions, comma-separated; empty takes any file. A picker filters by it, but a drop, a mobile picker or
// «All files» can still hand over anything, so a field checks again with `acceptsFile`.

/** The entries of an `accept` list, trimmed and in lower case. */
export function acceptEntries(accept: string): string[] {
  return accept
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/** Whether the file matches an entry of `accept`; an empty list takes any file. */
export function acceptsFile(file: { name: string; type: string }, accept: string): boolean {
  const list = acceptEntries(accept);
  if (!list.length) return true;
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return list.some((entry) => {
    if (entry.startsWith('.')) return name.endsWith(entry);
    if (entry.endsWith('/*')) return type.startsWith(entry.slice(0, -1));
    return type === entry;
  });
}

const takesAny = (accept: string, family: RegExp): boolean => {
  const list = acceptEntries(accept);
  return !list.length || list.some((entry) => family.test(entry));
};

/** The field takes a photo: any file, or a list with an image type. */
export const takesImages = (accept: string): boolean => takesAny(accept, /^image\//);

/** The field takes a photo, a video or a sound: Android then puts its camera or its photos before the files. */
export const takesMedia = (accept: string): boolean => takesAny(accept, /^(?:image|video|audio)\//);
