// After a deploy an open tab still asks for the old hashed chunks, so a screen's `import()` fails, and per the HTML
// module map a failed module URL stays failed for the life of the document. As Nuxt, Next.js and Remix do, the screen
// asked for opens in a fresh document, once the server answers for that file (a 404 is the deploy). Without an answer
// the fresh document would be the browser's error page, so the person keeps the screen and a toast with Retry says so.
// A piece a screen loads on demand past the router (the reader of a PDF in a file's viewer) is lost the same way: its
// screen hands the error to `reloadAfresh`, and the page itself loads again.
// Not handled here: a document's first screen (the project's entry decides) and a screen whose own code throws.
import type { Router } from 'vue-router';

import { serverAnswers } from '../sdk/reachability';
import { shellText } from './i18n';
import type { SessionMe } from './session';
import { toast } from './toast';

/** The toast's id, so a second failure replaces it instead of stacking. */
export const VIEW_LOAD_TOAST = 'view-load-failed';

/** How long the check of the file may take before the network counts as gone. */
export const VIEW_LOAD_CHECK_MS = 5000;

// How each engine words "the file behind this screen never arrived" (Chromium, Firefox, Safari), and Vite's preload
// helper for the stylesheet half of a chunk.
const VIEW_LOAD_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'unable to preload css',
];

/** True when `error` is the browser failing to FETCH a file of the page (a screen's, or a piece it loads), not its own
 *  code throwing. */
export function isViewLoadError(error: unknown): error is Error {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return VIEW_LOAD_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

/**
 * `href` as an address of this origin, or `null` when it would leave it: the router keeps whatever path it is
 * handed, and `//host/x` comes back unchanged and reads as another origin to the browser.
 */
export function sameOriginHref(href: string, here: string): string | null {
  try {
    const url = new URL(href, here);
    return url.origin === new URL(here).origin ? href : null;
  } catch {
    return null;
  }
}

/**
 * The file the browser could not fetch, the address its message ends with (Chromium, Firefox, Vite's CSS; in
 * development a screen's source, `….vue`); Safari names none.
 */
export function failedFileOf(error: Error): string | undefined {
  return /(?:https?:\/\/|\/)\S+$/.exec(error.message.trim())?.[0];
}

/** The name of the session's app whose screens live under `path`'s first segment («My apps» names it the same). */
export function appNameOf(me: SessionMe | undefined, path: string): string | undefined {
  const head = (p: string) => p.split(/[/?#]/)[1];
  const wanted = head(path);
  if (!me || !wanted) return undefined;
  const section = me.menu.find(
    (s) => me.apps.some((app) => app.label === s.id) && s.items.some((item) => head(item.path) === wanted),
  );
  return section?.label || undefined;
}

/**
 * Once the server answers for the file `error` says never arrived (a 404 is the deploy), `open`s `href` in a fresh
 * document, which brings the new version, and true; false, with nothing opened, offline or without an answer.
 */
async function openAfresh(error: Error, href: string, open: (url: string) => void): Promise<boolean> {
  const probe = failedFileOf(error) ?? href;
  if (window.navigator.onLine === false || !(await serverAnswers(probe, VIEW_LOAD_CHECK_MS))) return false;
  open(href);
  return true;
}

/**
 * For a piece a screen loads on demand whose file never arrived (`isViewLoadError`): the page loads again once the
 * server answers for that file, and true; false when nothing answers, for the screen to say so where the piece goes.
 */
export function reloadAfresh(error: Error): Promise<boolean> {
  return openAfresh(error, window.location.href, () => window.location.reload());
}

/**
 * Installs the recovery on the shell's router; `open` is a document navigation (the router's `redirect`), `nameOf`
 * the app a path belongs to, for the notice.
 */
export function installViewLoadRecovery(
  router: Router,
  open: (url: string) => void,
  nameOf: (path: string) => string | undefined = () => undefined,
): void {
  router.onError((error, to, from) => {
    // Registering a listener switches off vue-router's own `console.error`: whatever is not handled here stays loud.
    // An empty `matched` is the document's first navigation, which has no screen to keep.
    if (!isViewLoadError(error) || from.matched.length === 0) {
      console.error(error);
      return;
    }
    const href = sameOriginHref(router.resolve(to.fullPath).href, window.location.href);
    const app = nameOf(to.path);
    const message = app ? shellText('launcher.openFailed').replace('{app}', app) : shellText('viewLoad.failed');
    const sayIt = (retry: () => void) =>
      toast({
        message,
        tone: 'error',
        duration: 0,
        id: VIEW_LOAD_TOAST,
        action: { label: shellText('viewLoad.retry'), run: retry },
      });

    const recover = async (): Promise<void> => {
      if (href && (await openAfresh(error, href, open))) return;
      console.error(error);
      sayIt(href ? () => void recover() : () => window.location.reload());
    };
    void recover();
  });
}
