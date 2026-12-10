import { inject, nextTick, onBeforeUnmount, onMounted, watch } from 'vue';
import { type RouteLocationNormalized, type RouteLocationNormalizedLoaded, routeLocationKey, type Router, routerKey } from 'vue-router';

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
/** The fields an address that leaves them out does not reset: the rest have their own defaults. */
const KEPT_WHEN_LEFT_OUT: readonly Field[] = ['search', 'page', 'columns', 'expanded', 'modal'];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const entries = (query: RouteQuery) => Object.entries(query).filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b));
/** A query by content: the order of its parameters is no change. */
const sameQuery = (a: RouteQuery, b: RouteQuery): boolean => same(entries(a), entries(b));

/** What the address asks of the table: a parameter it leaves out keeps what the table started with. PURE. */
export function wantedState(query: RouteQuery, config: TableQueryConfig, start: TableQueryState): TableQueryState {
  const said = parseQuery(query, config);
  const silent = parseQuery({}, config);
  const kept = KEPT_WHEN_LEFT_OUT.filter((field) => same(said[field], silent[field]));
  const undeclared = Object.entries(start.filters).filter(([name]) => !config.filterNames.includes(name));
  const filters = { ...Object.fromEntries(undeclared), ...said.filters };
  return { ...said, ...Object.fromEntries(kept.map((field) => [field, start[field]])), filters };
}

/** What the table starts with. A screen may read its search and its filters from the address itself: those are the
 *  address's, not a start to come back to when it stops naming them. PURE. */
export function startingState(given: TableQueryState, query: RouteQuery, config: TableQueryConfig): TableQueryState {
  const said = parseQuery(query, config);
  const filters = Object.entries(given.filters).filter(([name, value]) => said.filters[name] !== value);
  return { ...given, search: given.search.trim() === said.search ? '' : given.search, filters: Object.fromEntries(filters) };
}

/** The table's own parameters of an address: the rest are the screen's, or another table's. PURE. */
export function ownQuery(query: RouteQuery, config: TableQueryConfig): RouteQuery {
  const others = writeQuery(query, parseQuery({}, config), config);
  return Object.fromEntries(Object.entries(query).filter(([name]) => !Object.hasOwn(others, name)));
}

type Step = { go: 'back' } | { go: 'push' | 'replace'; query: RouteQuery };

/** How the address follows the table: a dialog closed by its own button goes back when it added its entry, one that
 *  opens adds an entry, anything else replaces the entry; nothing when the address already says it. PURE. */
export function stepTo(query: RouteQuery, now: TableQueryState, { config, pushedDialog }: { config: TableQueryConfig; pushedDialog: boolean }): Step | null {
  const shown = parseQuery(query, config);
  if (shown.modal !== null && now.modal === null && pushedDialog) return { go: 'back' };
  const next = writeQuery(query, now, config);
  if (sameQuery(next, query)) return null;
  return { go: shown.modal === null && now.modal !== null ? 'push' : 'replace', query: next };
}

/** One table kept in step with the address. */
interface Sync {
  router: Router;
  route: RouteLocationNormalizedLoaded;
  source: RouteQuerySource;
  config: () => TableQueryConfig;
  /** Ionic keeps a screen mounted under the next one, and the route is the app's: only its own path is the table's. */
  onView: () => boolean;
  /** What the table showed before the address was read. */
  start: TableQueryState;
  /** Until the parent has taken the address in, what the table shows is not yet what it says. */
  restoring: boolean;
  /** The open dialog has the list in the entry behind it (it added its own), which closing it takes back. */
  pushedDialog: boolean;
  /** Back is on its way: the address in between is not the person's. */
  goingBack: boolean;
  /** The way to another screen (a row that opens) is on its way: an address written now would cancel it. */
  leavingTo: RouteLocationNormalized | null;
  /** The table's own part of the address it wrote or followed last: an address that says the same of this table is no
   *  news. */
  seen: RouteQuery;
}

/** The entry behind this one in the history is the list without the dialog the address opens (a reload over it, Forward
 *  onto it): closing the dialog then goes back to it, as when the table added its entry. */
function listBehind(sync: Sync): boolean {
  const back = (sync.router.options.history.state as { back?: unknown }).back;
  if (typeof back !== 'string') return false;
  const behind = sync.router.resolve(back);
  const list = writeQuery(sync.route.query, { ...parseQuery(sync.route.query, sync.config()), open: null, modal: null }, sync.config());
  return behind.path === sync.route.path && sameQuery(behind.query, list);
}

/** The address put on the table. The page goes last, once the parent settled (`later`): a new search or new filters send
 *  its list back to the first page. On mounting, before the parent's own `onMounted`, which opens its first query. */
function restore(sync: Sync, target: TableQueryState, later: (run: () => void) => void): void {
  sync.restoring = true;
  sync.pushedDialog = listBehind(sync);
  const now = sync.source.state();
  const changed = (Object.keys(target) as Field[]).filter((field) => field !== 'page' && !same(target[field], now[field]));
  sync.source.apply(Object.fromEntries(changed.map((field) => [field, target[field]])));
  later(() => {
    if (target.page !== sync.source.state().page) sync.source.apply({ page: target.page });
    void nextTick(() => {
      sync.restoring = false;
      write(sync);
    });
  });
}

/** What the table shows now, written to the address. */
function write(sync: Sync): void {
  if (sync.restoring || sync.goingBack || sync.leavingTo || !sync.onView()) return;
  const now = sync.source.state();
  const step = stepTo(sync.route.query, now, { config: sync.config(), pushedDialog: sync.pushedDialog });
  if (step?.go === 'back') void closeDialog(sync);
  if (!step || step.go === 'back') return;
  sync.pushedDialog = step.go === 'push' || (sync.pushedDialog && now.modal !== null);
  sync.seen = ownQuery(step.query, sync.config());
  // The screen's own `#` (a tab) stays: a location of only a query would drop it.
  void sync.router[step.go]({ query: step.query, hash: sync.route.hash });
}

/** While the way to another screen is on its way (its page still loading), the table holds what it would write; when
 *  that way ends without leaving (refused, another took its place, or its page failed to load), it writes it. Gives
 *  what stops listening. */
function holdWhileLeaving(sync: Sync, ownPath: string): () => void {
  const ended = (to: RouteLocationNormalized): void => {
    if (to !== sync.leavingTo) return;
    sync.leavingTo = null;
    write(sync);
  };
  const stops = [
    sync.router.beforeEach((to) => {
      if (to.path !== ownPath) sync.leavingTo = to;
    }),
    sync.router.afterEach(ended),
    // A way that throws never reaches `afterEach`. The error itself is the app's to report: with any listener
    // registered vue-router no longer logs it, and the shell's own listener does.
    sync.router.onError((_error, to) => ended(to)),
  ];
  return () => stops.forEach((stop) => stop());
}

/** The dialog's own button closed it: Back takes its entry away, then the address gets what it applied. */
async function closeDialog(sync: Sync): Promise<void> {
  sync.pushedDialog = false;
  sync.goingBack = true;
  const left = new Promise<void>((resolve) => {
    const stop = watch(
      () => sync.route.query,
      () => {
        stop();
        resolve();
      },
    );
  });
  sync.router.back();
  await left;
  sync.goingBack = false;
  write(sync);
}

/** An address changed by the browser (Back, a link to the same list) put on the table. */
function follow(sync: Sync, query: RouteQuery): void {
  if (!sync.onView()) return;
  const own = ownQuery(query, sync.config());
  const news = !sameQuery(own, sync.seen);
  sync.seen = own;
  // Back on the list with nothing new for it in the address: what was held while the person was away is written now.
  if (!news) write(sync);
  if (!news || sync.restoring || sync.goingBack) return;
  const target = wantedState(query, sync.config(), sync.start);
  if (!same(target, sync.source.state())) restore(sync, target, (run) => void nextTick(run));
}

/** The table left the screen (another view, another tab) while the screen is on view: its state leaves the address, so
 *  the next table there, or this one back, does not take it for its own. */
function leave(sync: Sync): void {
  if (!sync.onView()) return;
  sync.restoring = true;
  const next = writeQuery(sync.route.query, parseQuery({}, sync.config()), sync.config());
  if (!sameQuery(next, sync.route.query)) void sync.router.replace({ query: next, hash: sync.route.hash });
}

/**
 * The table's search, sort, filters, page, page size, columns, open row and open dialog kept in vue-router's
 * `route.query` with `routeQuery.ts`, so a reload, Back or a shared link shows the list as it was left. Every change
 * replaces the entry but a dialog's opening, which adds one that Back closes; closed with its own button it goes back
 * in the history (or, opened from a link, replaces its entry). Without a router, nothing.
 */
export function useRouteQuery(source: RouteQuerySource): void {
  const router = inject(routerKey, null);
  const route = inject(routeLocationKey, null);
  if (!router || !route || source.key === undefined || source.key === false) return;
  const prefix = typeof source.key === 'string' && source.key ? { key: source.key } : {};
  const ownPath = route.path;
  const start = startingState(source.state(), route.query, { ...source.config(), ...prefix });
  const config = (): TableQueryConfig => {
    const table = source.config();
    return { ...table, ...prefix, defaults: { ...table.defaults, filters: start.filters } };
  };
  const sync: Sync = {
    router,
    route,
    source,
    config,
    onView: () => route.path === ownPath,
    start,
    restoring: true,
    pushedDialog: false,
    goingBack: false,
    leavingTo: null,
    seen: ownQuery(route.query, config()),
  };
  const stopHolding = holdWhileLeaving(sync, ownPath);
  restore(sync, wantedState(route.query, sync.config(), sync.start), onMounted);
  watch(() => JSON.stringify(source.state()), () => write(sync));
  watch(() => route.query, (query) => follow(sync, query));
  onBeforeUnmount(() => {
    stopHolding();
    leave(sync);
  });
}
