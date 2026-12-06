// Where the topbar's Back goes. A screen hangs from the nearest screen above it in its own route — `/demo/items/:id/edit`
// from `/demo/items/:id`, the root of an app from Home — read off the route templates, so a word of the address is never
// taken for an id (`/employees/roles/x` hangs from `/employees`, not from the person «roles»).
import type { RouteLocationRaw, Router } from 'vue-router';

/** The part of Ionic's router (`navManager`, what `useIonRouter` wraps) that Back uses. */
export interface IonicNavigation {
  canGoBack: (deep?: number) => boolean;
  goBack: () => void;
  handleNavigate: (to: RouteLocationRaw, action: 'pop', direction: 'back') => void;
}

const segments = (path: string): string[] => path.split('/').filter(Boolean);

/** The route on view: its address and the route records it matched. */
export type OnView = { path: string; matched: readonly { path: string }[] };

export function parentPath(router: Router, route: OnView, homePath: string): string {
  const template = segments(route.matched.at(-1)?.path ?? route.path);
  const address = segments(route.path);
  const screens = new Set(router.getRoutes().filter((record) => !record.redirect).map((record) => record.path));
  // Template and address match segment by segment up to the shorter one (an optional last part, a catch-all).
  for (let depth = template.length - 1; depth > 0; depth -= 1) {
    if (screens.has(`/${template.slice(0, depth).join('/')}`)) return `/${address.slice(0, depth).join('/')}`;
  }
  return homePath;
}

/** The browser's own list of history entries (the Navigation API), where the browser has one. */
interface HistoryEntries {
  entries: () => readonly Pick<NavigationHistoryEntry, 'url'>[];
  readonly currentEntry: Pick<NavigationHistoryEntry, 'index'> | null;
}

/** How many entries down the history Back goes, and the path of the screen it lands on (none when nothing is there). */
export type Landing = { steps: number; previous: string | undefined };

const pathOf = (address: string): string => address.split(/[?#]/, 1)[0];

/**
 * Back leaves the screen: it goes past the entries right below this one with the same path and another query or hash (a
 * record opened and closed over a list), which the browser's own Back walks one by one. Without the browser's list of
 * entries, one entry down, onto vue-router's `history.state.back`.
 */
export function landing({ history, navigation }: { history: { state: unknown }; navigation?: HistoryEntries }): Landing {
  const index = navigation?.currentEntry?.index ?? -1;
  if (!navigation || index < 0) {
    const back = (history.state as { back?: unknown } | null)?.back;
    return { steps: 1, previous: typeof back === 'string' ? pathOf(back) : undefined };
  }
  const urls = navigation.entries().map(({ url }) => (url ? new URL(url).pathname : undefined));
  let steps = 1;
  while (index - steps >= 0 && urls[index - steps] === urls[index]) steps += 1;
  return { steps, previous: urls[index - steps] };
}

/**
 * Back to `to`, the screen this one hangs from. The screen it came down from wins (Ionic's stack), except on the root of
 * an app, which always goes Home: it is reached sideways («My apps», the side menu), never by coming down. When the
 * screen it lands on in the browser's history (`previous`) already is `to`, it steps back onto it rather than stacking a
 * second copy, so the system Back that follows never lands on the same screen again. More than one entry down is
 * vue-router's `go`, which Ionic follows as a Back of the browser.
 */
export function goBack(
  nav: IonicNavigation,
  to: string,
  { homePath, previous, steps, go }: Landing & { homePath: string; go: (delta: number) => void },
): void {
  if (previous !== to && (to === homePath || !nav.canGoBack(steps))) nav.handleNavigate(to, 'pop', 'back');
  else if (steps === 1) nav.goBack();
  else go(-steps);
}
