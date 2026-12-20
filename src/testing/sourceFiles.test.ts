// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { useTempTree } from './__tests__/tempTree';
import { readSources, sourceFiles } from './sourceFiles';

describe('sourceFiles', () => {
  it('joins what the globs matched, each file once, sorted and with `/`', () => {
    expect(sourceFiles(['a/*.vue', '**/*.vue'], [['a\\z.vue', 'a/b.vue'], ['a/b.vue', 'c.vue']])).toEqual({
      files: ['a/b.vue', 'a/z.vue', 'c.vue'],
      emptyGlobs: [],
    });
  });

  it('leaves out tests and dependencies, and names the globs left with no file', () => {
    expect(
      sourceFiles(
        ['src/*.ts', 'node_modules/**/*.css', 'none/*.css', 'src/**/*.ts'],
        [['src/x.test.ts'], ['node_modules/p/y.css'], [], ['src/__tests__/h.ts', 'src/app.ts']],
      ),
    ).toEqual({ files: ['src/app.ts'], emptyGlobs: ['src/*.ts', 'node_modules/**/*.css', 'none/*.css'] });
  });
});

describe('readSources', () => {
  const tree = useTempTree('erplora-read-sources-');

  it('lists the globs under the root and reads each file once, in the order of `files`', async () => {
    tree.put('b/y.css', 'y');
    tree.put('a/x.vue', 'x');
    tree.put('a/x.test.ts', 'skipped');

    expect(await readSources({ root: tree.root, sources: ['a/*', '**/*.css', 'none/*'] })).toEqual({
      files: ['a/x.vue', 'b/y.css'],
      texts: ['x', 'y'],
      emptyGlobs: ['none/*'],
    });
  });
});
