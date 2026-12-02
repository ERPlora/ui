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

/**
 * Back to `to`, the screen this one hangs from. The screen it came down from wins (Ionic's stack), except on the root of
 * an app, which always goes Home: it is reached sideways («My apps», the side menu), never by coming down. When the
 * entry below in the browser's history (`previous`, vue-router's `history.state.back`) already is `to`, it steps back
 * onto it rather than stacking a second copy, so the system Back that follows never lands on the same screen again.
 */
export function goBack(nav: IonicNavigation, to: string, { homePath, previous }: { homePath: string; previous: unknown }): void {
  if (previous === to || (to !== homePath && nav.canGoBack())) nav.goBack();
  else nav.handleNavigate(to, 'pop', 'back');
}
