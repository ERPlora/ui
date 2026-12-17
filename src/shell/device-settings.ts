// What this device remembers for whoever uses it (the interface size, the side menu folded or open), in the browser's
// `localStorage`. A person's own choices live in their profile instead. A storage that refuses (blocked, or full) keeps
// nothing and breaks nothing.
const PREFIX = 'erplora.device.';

function storage(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
  return globalThis.localStorage ?? undefined;
}

export function readDeviceSetting(name: string): string | null {
  try {
    return storage()?.getItem(PREFIX + name) ?? null;
  } catch {
    return null;
  }
}

/** Whether the device kept it. */
export function writeDeviceSetting(name: string, value: string): boolean {
  try {
    const kept = storage();
    kept?.setItem(PREFIX + name, value);
    return kept !== undefined;
  } catch (error) {
    console.warn(`ui: this device did not keep ${name}`, error);
    return false;
  }
}
