import { vi } from 'vitest';

type Watcher = { callback: ResizeObserverCallback; targets: Set<Element> };

/**
 * happy-dom lays nothing out and its ResizeObserver never reports. This one reports the width a test gives the bar,
 * as the browser does once it has laid the bar out: when it starts observing and on every `resize`.
 */
export function barOfWidth(width: number) {
  const watchers = new Set<Watcher>();
  let current = width;
  const report = (watcher: Watcher) => {
    const entries = [...watcher.targets].map((target) => ({ target, contentRect: { width: current } }));
    if (entries.length) watcher.callback(entries as unknown as ResizeObserverEntry[], watcher as unknown as ResizeObserver);
  };

  class WidthObserver implements Watcher {
    readonly targets = new Set<Element>();
    constructor(readonly callback: ResizeObserverCallback) {
      watchers.add(this);
    }
    observe(target: Element) {
      this.targets.add(target);
      report(this);
    }
    unobserve(target: Element) {
      this.targets.delete(target);
    }
    disconnect() {
      this.targets.clear();
    }
  }

  vi.stubGlobal('ResizeObserver', WidthObserver);
  return {
    resize(next: number) {
      current = next;
      watchers.forEach(report);
    },
    /** How many boxes are still observed: none once the bar has gone. */
    observed: () => [...watchers].reduce((count, watcher) => count + watcher.targets.size, 0),
  };
}
