import { glob, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Tests and dependencies are not app code: they may break a guardrail on purpose. */
const SKIPPED = /\.test\.ts$|(?:^|\/)__tests__\/|(?:^|\/)node_modules\//;

/** What each of the `sources` globs matched (`globbed`, in their order), tests and `node_modules` aside: the files,
 *  each once and sorted, and the globs that matched none. */
export function sourceFiles(sources: readonly string[], globbed: readonly string[][]): { files: string[]; emptyGlobs: string[] } {
  const files = new Set<string>();
  const emptyGlobs: string[] = [];
  sources.forEach((pattern, index) => {
    const matched = globbed[index].map((file) => file.replaceAll('\\', '/')).filter((file) => !SKIPPED.test(file));
    if (matched.length === 0) emptyGlobs.push(pattern);
    for (const file of matched) files.add(file);
  });
  return { files: [...files].sort(), emptyGlobs };
}

export interface SourceOptions {
  /** The folder the globs, and the files reported, are relative to. */
  readonly root: string;
  /** Globs of the files to read (`src/**\/*.vue`, `apps/*\/apps.py`…). */
  readonly sources: readonly string[];
}

/**
 * `sourceFiles` for the `sources` globs under `root`, and the text of each file in the same order, listed and read at
 * once by Node's own pool of threads, without holding the thread that waits for it. A Vitest worker answers its run
 * only while its event loop turns, and the run fails once one is held past a minute: an app's whole tree, read file by
 * file on a loaded machine, each first open waiting on its own, can take that long.
 */
export async function readSources({ root, sources }: SourceOptions): Promise<{ files: string[]; texts: string[]; emptyGlobs: string[] }> {
  const globbed = await Promise.all(
    sources.map(async (pattern) => {
      const matched: string[] = [];
      for await (const file of glob(pattern, { cwd: root })) matched.push(file);
      return matched;
    }),
  );
  const { files, emptyGlobs } = sourceFiles(sources, globbed);
  const texts = await Promise.all(files.map((file) => readFile(join(root, file), 'utf8')));
  return { files, texts, emptyGlobs };
}
