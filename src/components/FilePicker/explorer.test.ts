import { describe, expect, it, vi } from 'vitest';

import { explorerAvailable, type ExplorerWindow, openExplorer } from './explorer';

const handle = (file: File) => ({ getFile: () => Promise.resolve(file) });
const PDF = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });
const SHEET = new File(['a,b'], 'prices.csv', { type: 'text/csv' });

describe('explorerAvailable', () => {
  it('is true where the browser opens its file explorer by itself', () => {
    expect(explorerAvailable({ showOpenFilePicker: vi.fn() })).toBe(true);
    expect(explorerAvailable({})).toBe(false);
  });
});

describe('openExplorer', () => {
  it('opens the explorer on every file and gives the files chosen', async () => {
    const showOpenFilePicker = vi.fn(() => Promise.resolve([handle(PDF), handle(SHEET)]));
    await expect(openExplorer(true, { showOpenFilePicker } as ExplorerWindow)).resolves.toEqual([PDF, SHEET]);
    expect(showOpenFilePicker).toHaveBeenCalledWith({ multiple: true });
  });

  it('gives nothing when the person closes the explorer without choosing', async () => {
    const showOpenFilePicker = vi.fn(() => Promise.reject(new DOMException('The user aborted a request.', 'AbortError')));
    await expect(openExplorer(false, { showOpenFilePicker } as ExplorerWindow)).resolves.toEqual([]);
  });

  it('lets any other failure through, for the field to say it', async () => {
    const refused = new DOMException('Not allowed', 'NotAllowedError');
    const showOpenFilePicker = vi.fn(() => Promise.reject(refused));
    await expect(openExplorer(false, { showOpenFilePicker } as ExplorerWindow)).rejects.toBe(refused);
  });
});
