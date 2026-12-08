// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { readRepoFile, versionedFiles } from './__tests__/repo-files';

// Ionic takes a closed popover off the screen for about 300 ms and only then says `didDismiss`; meanwhile what opened it
// can be tapped again, and the popover it opens is a new one. A component that closes its state on `didDismiss` closes
// that new one too: the state follows `willDismiss`, and `didDismiss` only runs what must wait until it has gone.

const POPOVER_TAG = /<ion-popover\b(?:[^>"']|"[^"]*"|'[^']*')*>/g;
const DID_DISMISS = /@did-dismiss="([^"]*)"/;
const CLOSES_STATE = /=\s*false\b|emit\(\s*'(?:close|dismiss)'/;

/** The `@did-dismiss` handlers of the popovers of `sfc` that close the open state. */
function closingOnDidDismiss(sfc: string): string[] {
  return [...sfc.matchAll(POPOVER_TAG)]
    .map((tag) => DID_DISMISS.exec(tag[0])?.[1])
    .filter((handler): handler is string => handler !== undefined && CLOSES_STATE.test(handler));
}

describe('a popover’s open state', () => {
  it('is caught when its end (`didDismiss`) closes it', () => {
    const sfc = `<template>
      <ion-popover :is-open="open" @did-dismiss="open = false"><p /></ion-popover>
      <ion-popover :is-open="isOpen" :event="anchor" @did-dismiss="emit('dismiss')" />
      <ion-popover :is-open="menuOpen" @did-dismiss="emit('close')" />
    </template>`;
    expect(closingOnDidDismiss(sfc)).toEqual(['open = false', "emit('dismiss')", "emit('close')"]);
  });

  it('passes when it follows the start of the closing and the end only runs what waits for it', () => {
    const sfc = `<template>
      <ion-popover :is-open="open" @will-dismiss="open = false" @did-dismiss="onDismissed" />
      <ion-popover :is-open="list" :style="{ width: w > 0 ? 'a' : 'b' }" @did-dismiss="onDidDismiss" />
    </template>`;
    expect(closingOnDidDismiss(sfc)).toEqual([]);
  });

  it('follows the start of the closing in every component of the library', () => {
    const closing = versionedFiles()
      .filter((path) => path.startsWith('src/') && path.endsWith('.vue'))
      .flatMap((path) => closingOnDidDismiss(readRepoFile(path) ?? '').map((handler) => `${path}: ${handler}`));
    expect(closing).toEqual([]);
  });
});
