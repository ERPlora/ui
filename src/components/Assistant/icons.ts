// The icons of the assistant's composer that the shell's registry does not name (paperclip, stop): baked at build time
// exactly as the shell bakes its non-Ionicons sets (`unplugin-icons`, raw compiler, `erploraVite()`), painted with
// `ion-icon`'s `src` as a `data:` URL — nothing is fetched.
import paperclip from '~icons/lucide/paperclip';
import square from '~icons/lucide/square';

import type { AssistantMode } from './history';

const svgUrl = (svg: string): string => `data:image/svg+xml;utf8,${svg}`;

export const ASSISTANT_ICONS = Object.freeze({
  attach: svgUrl(paperclip),
  stop: svgUrl(square),
});

/** The assistant's own icon in each mode, by its name in the shell's registry. */
export const MODE_ICONS: Readonly<Record<AssistantMode, string>> = Object.freeze({
  server: 'ion:sparkles-outline',
  browser: 'lucide:bot',
});

/** The icon of the assistant in `mode`: the robot tells the browser's mode apart only beside the server's; when it is the
 *  `only` one, it is just the assistant. */
export function modeIcon(mode: AssistantMode, only: boolean): string {
  return only ? MODE_ICONS.server : MODE_ICONS[mode];
}
