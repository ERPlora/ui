// Shared by this package and the apps that use it: the yellow of the warnings (`--ion-color-warning`) is for backgrounds
// and borders. Written as text it reads 2:1 on white; text and icons take `--ep-warning-text`.
// Node only (it reads the disk): import it from tests, never from app code.
import { readSources, type SourceOptions } from './sourceFiles';

/** What a `color` or an Ionic control's `--color` is given, whether in a sheet or in an inline style. */
const INK = /(?<![\w-])(?:--)?color\s*:\s*([^;{}"]+)/g;
const YELLOW = /--ion-color-warning(?:-shade|-tint)?(?![\w-])/;

export interface PaleWarningInk {
  /** Relative to `root`, with `/`. */
  readonly file: string;
  readonly line: number;
  /** As written. */
  readonly value: string;
}

export interface PaleWarningInksResult {
  /** Each colour of a text or an icon that takes the yellow, by file and position. */
  readonly pale: PaleWarningInk[];
  /** Globs that matched no file: the guardrail would pass vacuously on them. */
  readonly emptyGlobs: string[];
}

function paleIn(file: string, text: string): PaleWarningInk[] {
  // Comments out, each character kept as a space so that every line keeps its number.
  const css = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  return [...css.matchAll(INK)]
    .filter(([, value]) => YELLOW.test(value))
    .map((m) => ({ file, line: css.slice(0, m.index).split('\n').length, value: m[1].trim() }));
}

/** Reads every file the `sources` globs match under `root` (tests and `node_modules` aside) and reports each text or
 *  icon written with the yellow of the warnings. A glob that matches nothing goes to `emptyGlobs`. */
export async function paleWarningInks({ root, sources }: SourceOptions): Promise<PaleWarningInksResult> {
  const { files, texts, emptyGlobs } = await readSources({ root, sources });
  return { pale: files.flatMap((file, index) => paleIn(file, texts[index])), emptyGlobs };
}
