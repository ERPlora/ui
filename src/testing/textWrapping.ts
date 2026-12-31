// Shared by this package and the apps that use it: where a text may break is said once, in the theme's `text.css`, and
// each test keeps its own list of the files that still say it themselves.

const PROPERTY = /(?<![\w-])(?:overflow-wrap|word-wrap|word-break|line-break|overflowWrap|wordWrap|wordBreak|lineBreak)['"]?\s*:/g;
/** Tailwind's own names for the same properties, in a `class`. */
const UTILITY = /(?<=class="[^"]*)(?<![\w-])(?:break-(?:all|words|keep|normal)|wrap-(?:anywhere|break-word|normal))(?![\w-])/g;

/** `text` with its block comments blanked, line breaks kept: what a comment says is no style. */
export function withoutComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

/** The lines of a stylesheet or a component (`name`, a `.css` or a `.vue`) that say where a text may break. */
export function saysWhereToBreak(text: string, name: string): number[] {
  if (!name.endsWith('.css') && !name.endsWith('.vue')) return [];
  const source = withoutComments(text);
  const lines = [...source.matchAll(PROPERTY), ...source.matchAll(UTILITY)].map((match) => source.slice(0, match.index).split('\n').length);
  return [...new Set(lines)].sort((a, b) => a - b);
}
