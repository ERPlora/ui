import { inject, nextTick, onMounted, watch } from 'vue';
import { routeLocationKey, routerKey } from 'vue-router';

import { parseQuery, type RouteQuery, type TableQueryConfig, type TableQueryState, writeQuery } from './routeQuery';

export interface RouteQuerySource {
  /** The `routeQuery` prop, read once: `true` keeps the state under its own names, a text under that prefix. */
  key: boolean | string | undefined;
  config: () => Omit<TableQueryConfig, 'key'>;
  /** What the table shows now. */
  state: () => TableQueryState;
  /** Puts on the table what the address says, as a pick of the person would (the parent hears it). */
  apply: (changes: Partial<TableQueryState>) => void;
}

type Field = keyof TableQueryState;
/** The fields an address that leaves them out does not reset: sort, direction and size have their own defaults. */
const KEPT_WHEN_LEFT_OUT: readonly Field[] = ['search', 'filters', 'columns', 'expanded', 'modal'];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const entries = (query: RouteQuery) => Object.entries(query).filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b));
/** A query by content: the order of its parameters is no change. */
const sameQuery = (a: RouteQuery, b: RouteQuery): boolean => same(entries(a), entries(b));

/**
 * The table's search, sort, filters, page, page size, columns, open row and open dialog kept in vue-router's
 * `route.query` with `routeQuery.ts`, so a reload, Back or a shared link shows the list as it was left. Every change
 * replaces the entry but a dialog's opening, which adds one that Back closes; closed with its own button it goes back
 * in the history (or, opened from a link, replaces its entry). A parameter the address leaves out keeps what the table
 * started with. Ionic keeps a screen mounted under the next one and the route is the app's, not the screen's: the table
 * only reads and writes while its own path is on view. Without a router, nothing.
 */
export function useRouteQuery(source: RouteQuerySource): void {
  const router = inject(routerKey, null);
  const route = inject(routeLocationKey, null);
  if (!router || !route || source.key === undefined || source.key === false) return;
  const prefix = typeof source.key === 'string' && source.key ? { key: source.key } : {};
  const config = (): TableQueryConfig => ({ ...source.config(), ...prefix });
  const ownPath = route.path;
  const onView = (): boolean => route.path === ownPath;
  /** What the table showed before the address was read. */
  const start = source.state();
  /** Until the parent has taken the address in, what the table shows is not yet what it says. */
  let restoring = true;
  /** The open dialog added its own entry, which closing it takes back. */
  let pushedDialog = false;
  /** Back is on its way: the address in between is not the person's. */
  let goingBack = false;
  /** The address this table wrote last: coming back to it is no news (a filter the table started with and the
   *  person took away is left out of it, and would come back). */
  let written: RouteQuery | null = null;

  function wanted(query: RouteQuery): TableQueryState {
    const said = parseQuery(query, config());
    const silent = parseQuery({}, config());
    const kept = KEPT_WHEN_LEFT_OUT.filter((field) => same(said[field], silent[field]));
    return { ...said, ...Object.fromEntries(kept.map((field) => [field, start[field]])) };
  }
  function differences(target: TableQueryState): Partial<TableQueryState> {
    const now = source.state();
    const fields = (Object.keys(target) as Field[]).filter((field) => field !== 'page' && !same(target[field], now[field]));
    return Object.fromEntries(fields.map((field) => [field, target[field]]));
  }
  /** The page goes last, once the parent settled (`later`): a new search or new filters send its list back to the first
   *  page. On mounting, before the parent's own `onMounted`, which opens its first query. */
  function restore(target: TableQueryState, later: (run: () => void) => void): void {
    restoring = true;
    pushedDialog = false;
    source.apply(differences(target));
    later(() => {
      if (target.page !== source.state().page) source.apply({ page: target.page });
      void nextTick(() => {
        restoring = false;
        write();
      });
    });
  }

  function write(): void {
    if (restoring || goingBack || !onView()) return;
    const now = source.state();
    const shown = parseQuery(route.query, config());
    if (shown.modal !== null && now.modal === null && pushedDialog) {
      void closeDialog();
      return;
    }
    const next = writeQuery(route.query, now, config());
    if (sameQuery(next, route.query)) return;
    const opening = shown.modal === null && now.modal !== null;
    pushedDialog = opening || (pushedDialog && now.modal !== null);
    written = next;
    void (opening ? router.push({ query: next }) : router.replace({ query: next }));
  }
  /** The dialog's own button closed it: Back takes its entry away, then the address gets what it applied. */
  async function closeDialog(): Promise<void> {
    pushedDialog = false;
    goingBack = true;
    const left = new Promise<void>((resolve) => {
      const stop = watch(
        () => route.query,
        () => {
          stop();
          resolve();
        },
      );
    });
    router.back();
    await left;
    goingBack = false;
    write();
  }

  restore(wanted(route.query), onMounted);
  watch(() => JSON.stringify(source.state()), write);
  watch(
    () => route.query,
    (query) => {
      if (restoring || goingBack || !onView() || (written && sameQuery(query, written))) return;
      const target = wanted(query);
      if (!same(target, source.state())) restore(target, (run) => void nextTick(run));
    },
  );
}
