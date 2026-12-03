// The search box of a Vue component, named for a screen reader in the person's language (why, in `nameSearchbar`).
// Call it after every render, so it follows a change of the hint or the language and a searchbar created again.
import { pageLabel } from './labels';
import { nameSearchbar } from './nameSearchbar';

/** Names the inner input of the first `ion-searchbar` under `root` with `name()`, and its clear button
 *  with `clearName()` (by default «Clear search» in the language of the page). */
export function syncSearchbarInputName(
  root: ParentNode | null | undefined,
  name: () => string,
  clearName: () => string = () => pageLabel('clearSearch'),
): void {
  const bar = root?.querySelector('ion-searchbar');
  if (bar) nameSearchbar(bar, name, clearName);
}
