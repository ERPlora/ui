import { afterEach, describe, expect, it, vi } from 'vitest';

import { readDeviceSetting, writeDeviceSetting } from './device-settings';

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key: string) => items.get(key) ?? null,
    key: (index: number) => [...items.keys()][index] ?? null,
    removeItem: (key: string) => void items.delete(key),
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const refusing = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('device settings', () => {
  it('keeps a setting in the browser under its own name and reads it back', () => {
    const storage = memoryStorage();
    vi.stubGlobal('localStorage', storage);
    expect(writeDeviceSetting('interface-size', '70')).toBe(true);
    expect(storage.getItem('erplora.device.interface-size')).toBe('70');
    expect(readDeviceSetting('interface-size')).toBe('70');
  });

  it('a setting never written reads as nothing', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    expect(readDeviceSetting('interface-size')).toBeNull();
  });

  it('a storage that refuses keeps nothing and breaks nothing', () => {
    vi.stubGlobal('localStorage', refusing);
    expect(writeDeviceSetting('interface-size', '70')).toBe(false);
    expect(readDeviceSetting('interface-size')).toBeNull();
  });

  it('without a storage at all, nothing is kept', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(writeDeviceSetting('interface-size', '70')).toBe(false);
    expect(readDeviceSetting('interface-size')).toBeNull();
  });
});
