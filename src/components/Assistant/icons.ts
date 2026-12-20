// The icons of the assistant's composer that the shell's registry does not name (paperclip, stop): baked at build time
// exactly as the shell bakes its non-Ionicons sets (`unplugin-icons`, raw compiler, `erploraVite()`), painted with
// `ion-icon`'s `src` as a `data:` URL — nothing is fetched.
import paperclip from '~icons/lucide/paperclip';
import square from '~icons/lucide/square';

const svgUrl = (svg: string): string => `data:image/svg+xml;utf8,${svg}`;

export const ASSISTANT_ICONS = Object.freeze({
  attach: svgUrl(paperclip),
  stop: svgUrl(square),
});
