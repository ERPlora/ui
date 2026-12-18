// The device's file explorer, opened by the browser itself (`showOpenFilePicker`). On Android a file field that takes
// photos (or any file) first shows a chooser of the camera, the camcorder and the photos, in Chrome, or the photos
// alone, in the app's web view; the explorer opens straight on every file instead.

interface ExplorerHandle {
  getFile: () => Promise<File>;
}

/** What `openExplorer` uses of the window. */
export interface ExplorerWindow {
  showOpenFilePicker?: (options: { multiple: boolean }) => Promise<ExplorerHandle[]>;
}

/** The browser opens its file explorer by itself. */
export function explorerAvailable(win: ExplorerWindow = window as ExplorerWindow): boolean {
  return typeof win.showOpenFilePicker === 'function';
}

/** The files the person chooses in the explorer; none when they close it without choosing. */
export async function openExplorer(multiple: boolean, win: ExplorerWindow = window as ExplorerWindow): Promise<File[]> {
  try {
    const handles = (await win.showOpenFilePicker?.({ multiple })) ?? [];
    return await Promise.all(handles.map((handle) => handle.getFile()));
  } catch (failure) {
    if (failure instanceof DOMException && failure.name === 'AbortError') return [];
    throw failure;
  }
}
