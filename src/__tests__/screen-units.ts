// What the checks over the library's styles share (`screen-heights.test.ts`, `screen-widths.test.ts`).
import { readRepoFile, versionedFiles } from './repo-files';

/** What `linesOf` finds in each file of the components, the shell and its theme, as `<path>:<line>`. */
export function foundInTheLibrary(linesOf: (text: string, name: string) => number[]): string[] {
  return versionedFiles()
    .filter((path) => path.startsWith('src/') && !path.includes('/__tests__/'))
    .flatMap((path) => linesOf(readRepoFile(path) ?? '', path).map((line) => `${path}:${line}`));
}
