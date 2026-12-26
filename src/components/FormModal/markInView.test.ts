import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, shallowRef, type VNodeChild } from 'vue';

import * as components from '../index';
import { useFormRefusal } from './formRefusal';
import { bringMarkIntoView } from './markInView';
import { useRefusal } from './refusal';
import type { FormModalError } from './types';

const scrolled = vi.fn();
const mounted: VueWrapper[] = [];

beforeEach(() => {
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element, how) {
    scrolled(this.id, how);
  });
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.restoreAllMocks();
  scrolled.mockReset();
  document.body.innerHTML = '';
});

const broughtUp = (): string[] => scrolled.mock.calls.map(([id]) => id as string);

function form(html: string): HTMLElement {
  document.body.innerHTML = `<form>${html}</form>`;
  return document.body.firstElementChild as HTMLElement;
}

describe('bringMarkIntoView', () => {
  it('is in @erplora/ui/components, for a page that says by itself what is missing', () => {
    expect(components.bringMarkIntoView).toBe(bringMarkIntoView);
  });

  it('goes to the first thing marked once it is painted, moving no more than it needs', async () => {
    const root = form('<i id="ok"></i><i id="first"></i><p id="phrase" data-missing></p>');
    const done = bringMarkIntoView(root);
    root.querySelector('#first')?.classList.add('ion-invalid');
    await done;
    expect(scrolled.mock.calls).toEqual([['first', { block: 'nearest' }]]);
  });

  it('goes to a phrase written apart when no field is marked', async () => {
    await bringMarkIntoView(form('<i id="ok"></i><p id="phrase" data-missing></p>'));
    expect(broughtUp()).toEqual(['phrase']);
  });

  it('goes to a reason the page writes by itself when it comes before the marked field', async () => {
    await bringMarkIntoView(form('<small id="monday">Same time.</small><i id="field" class="ion-invalid"></i>'), { reasons: ['Same time.'] });
    expect(broughtUp()).toEqual(['monday']);
  });

  it('goes to the whole notice a reason the page writes by itself is in, its icon and padding with it', async () => {
    const root = form('<i id="ok"></i><div id="lines" class="inline-feedback" data-tone="warning"><div class="body">Add a dish.</div></div>');
    await bringMarkIntoView(root, { reasons: ['Add a dish.'] });
    expect(broughtUp()).toEqual(['lines']);
  });

  it('with nothing marked, goes to the notice that says the message, whole, and not to another one', async () => {
    const notice = (id: string, text: string) => `<div id="${id}" class="inline-feedback" data-tone="danger"><p>${text}</p></div>`;
    await bringMarkIntoView(form(notice('read', 'Could not read it.') + notice('refused', 'Not today.')), { message: 'Not today.' });
    expect(broughtUp()).toEqual(['refused']);
  });

  it('with nothing marked and other words than the message, goes to the red notice', async () => {
    await bringMarkIntoView(form('<div id="notice" class="inline-feedback" data-tone="danger">In our words.</div>'), { message: 'Not today.' });
    expect(broughtUp()).toEqual(['notice']);
  });

  // Ionic paints a field's reason a frame after it is marked, under it: at the end of a window there was no more room to
  // scroll to until then, and the reason stayed under the window's buttons.
  it('comes back to a field that grows as its reason is painted, once', async () => {
    const root = form('<i id="last" class="ion-invalid"></i>');
    let height = 56;
    vi.spyOn(root.querySelector('#last')!, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 100, height));
    requestAnimationFrame(() => (height = 80));
    await bringMarkIntoView(root);
    expect(scrolled.mock.calls).toEqual([['last', { block: 'nearest' }], ['last', { block: 'nearest' }]]);
  });

  it('stays where it is with nothing said, or with no form', async () => {
    await bringMarkIntoView(form('<i id="ok"></i>'));
    await bringMarkIntoView(null);
    expect(scrolled).not.toHaveBeenCalled();
  });
});

const REFUSED: FormModalError = { status: 422, code: 'invalid_payload', message: 'Check it.', fields: { name: 'Required.' } };
type Said = ReturnType<typeof useRefusal>;

function page(use: (root: () => Element | null, error: () => FormModalError | null) => Said) {
  const error = shallowRef<FormModalError | null>(null);
  let said!: Said;
  const Page = defineComponent({
    setup() {
      const root = shallowRef<Element | null>(null);
      said = use(() => root.value, () => error.value);
      const marked = (): VNodeChild => h('i', { id: 'name', class: { 'ion-invalid': !!said.fieldErrors.value.name } });
      return () => h('form', { ref: root }, [marked()]);
    },
  });
  mounted.push(mount(Page, { attachTo: document.body }));
  const refuse = async (next: FormModalError | null): Promise<void> => {
    error.value = next;
    await nextTick();
    await nextTick();
  };
  return { refuse, said: () => said };
}

describe('a refused form of a page', () => {
  it('brings into view the field its refusal marks', async () => {
    const { refuse } = page((root, error) => useFormRefusal(root, error));
    await refuse(REFUSED);
    expect(broughtUp()).toEqual(['name']);
  });

  it('does it again when the same refusal is said again, and not when it goes', async () => {
    const { refuse, said } = page((root, error) => useFormRefusal(root, error));
    await refuse(REFUSED);
    said().sayItAllAgain();
    await nextTick();
    await nextTick();
    expect(broughtUp()).toEqual(['name', 'name']);
    await refuse(null);
    said().sayItAllAgain();
    await nextTick();
    expect(broughtUp()).toHaveLength(2);
  });

  it('stays still while `inView` gives nothing: a save the person did not press', async () => {
    const { refuse } = page((root, error) => useFormRefusal(root, error, { inView: () => null }));
    await refuse(REFUSED);
    expect(scrolled).not.toHaveBeenCalled();
  });

  it('does the same for a form that says by hand what changed, given where it is', async () => {
    const { refuse } = page((root, error) => useRefusal(error, { inView: root }));
    await refuse(REFUSED);
    expect(broughtUp()).toEqual(['name']);
  });
});
