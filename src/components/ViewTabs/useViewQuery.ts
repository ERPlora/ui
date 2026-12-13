import { computed, inject, type MaybeRefOrGetter, toValue, type WritableComputedRef } from 'vue';
import { type LocationQuery, routeLocationKey, routerKey } from 'vue-router';

/** One of the sibling lists a screen shows one at a time. */
export interface ViewTab<V extends string = string> {
  id: V;
  label: string;
}

export interface ViewQueryOptions {
  /** The address parameter that names the view (`view`). */
  param?: string;
  /** Parameters the screen shares across its views (a day, a filter of the screen): they survive a change of view. */
  keep?: readonly string[];
}

export interface ViewQuery<V extends string> {
  view: WritableComputedRef<V>;
  show(next: V): Promise<void>;
}

/**
 * The view of a screen with sibling lists, kept in `?view=` so a reload or a shared link opens the same one; the first
 * view is the default and leaves the address clean. Changing view replaces the entry, so Back leaves the screen instead
 * of walking its views, and drops every parameter but `keep`: the list it leaves takes its search, page and open row
 * with it. Ionic keeps a screen mounted under the next one, so only its own path moves it. Without a router it shows
 * the first view.
 */
export function useViewQuery<V extends string>(views: MaybeRefOrGetter<readonly V[]>, options: ViewQueryOptions = {}): ViewQuery<V> {
  const router = inject(routerKey, null);
  const route = inject(routeLocationKey, null);
  const param = options.param ?? 'view';
  const ownPath = route?.path;
  const onView = (): boolean => route !== null && route.path === ownPath;
  const known = (asked: unknown): asked is V => toValue(views).includes(asked as V);
  const fromAddress = (): V => {
    const asked = route?.query[param];
    return known(asked) ? asked : toValue(views)[0];
  };

  let shown = fromAddress();
  const view = computed<V>({
    get: () => {
      if (onView()) shown = fromAddress();
      return shown;
    },
    set: (next) => void show(next),
  });

  async function show(next: V): Promise<void> {
    if (!router || !route || !onView() || !known(next) || next === view.value) return;
    const query: LocationQuery = {};
    for (const name of options.keep ?? []) {
      if (name in route.query) query[name] = route.query[name];
    }
    if (next !== toValue(views)[0]) query[param] = next;
    // The screen's own `#` stays: a location of only a query would drop it.
    await router.replace({ query, hash: route.hash });
  }

  return { view, show };
}
