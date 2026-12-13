// What the tests of the inbox pieces share: a piece mounted as a page uses it, in the person's language and in the
// document (Ionic's elements only come alive there), the ways of writing an inbox gives its composer, and how to read
// what an Ionic element says.
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils';
import type { Component } from 'vue';

import { createShellI18n } from '../../../shell/i18n';
import { PopoverStub } from '../../../testing/ionic';
import type { InboxComposerMode } from '../types';

export interface MountOptions {
  props?: Record<string, unknown>;
  /** A slot's content; a scoped slot gets what the piece hands it. */
  slots?: Record<string, (props: never) => unknown>;
  locale?: string;
  stubs?: Record<string, unknown>;
}

const mounted: VueWrapper[] = [];

export function mountPiece(component: Component, { props = {}, slots = {}, locale = 'en', stubs = {} }: MountOptions = {}): VueWrapper {
  const wrapper = mount(component as never, {
    props: props as never,
    slots: slots as never,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })], stubs: { IonPopover: PopoverStub, ...stubs } },
  }) as VueWrapper;
  mounted.push(wrapper);
  return wrapper;
}

/** For `afterEach`: every piece mounted by the test leaves the document. */
export function unmountAll(): void {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
}

/** Ionic's scoped elements hide their light DOM from `textContent`: what one says is read from its markup. */
export const said = (part: Pick<DOMWrapper<Element>, 'html'>): string =>
  part.html().replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** A prop the page holds, as its `v-model` left it. */
export const prop = (wrapper: VueWrapper, name: string): unknown => (wrapper.props() as Record<string, unknown>)[name];

export const MODES: InboxComposerMode[] = [
  { value: 'reply', label: 'Reply', icon: 'ion:arrow-undo-outline' },
  { value: 'reply-all', label: 'Reply all', icon: 'mdi:reply-all-outline' },
  { value: 'forward', label: 'Forward', icon: 'ion:arrow-redo-outline' },
  { value: 'note', label: 'Internal note', icon: 'material-symbols:sticky-note-2-outline', note: true },
];
