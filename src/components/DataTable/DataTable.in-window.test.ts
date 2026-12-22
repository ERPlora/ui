// A phone's list inside a FormModal grows at the end of the window's own scroll, as it does at the end of a page.
// Ionic's infinite scroll finds that scroll by the class `ion-content-scroll-host`; without it, it only leaves an
// error in the console and never asks for the next rows.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { PopoverStub } from '../../testing/ionic';
import { IonModalStub } from '../FormModal/__tests__/ionModalStub';
import FormModal from '../FormModal/FormModal.vue';
import { clearPage, settle, viewport } from './__tests__/harness';
import DataTable from './DataTable.vue';

const HOST = 'ion-content-scroll-host';
const ROWS = Array.from({ length: 10 }, (_, i) => ({ id: String(i), name: `Line ${i}` }));

const onLoadMore = vi.fn();

const ListWindow = defineComponent({
  props: { wrapper: { type: String as PropType<string | null>, default: null }, withTable: { type: Boolean, default: true } },
  setup(props) {
    const table = () =>
      h(DataTable as never, {
        serverSide: true,
        rows: ROWS,
        total: 120,
        page: 0,
        pageSize: 10,
        columns: [{ key: 'name', label: 'Name' }],
        onLoadMore,
      });
    const content = () => (props.withTable ? table() : h('input'));
    const inside = () => (props.wrapper ? h('div', { class: props.wrapper }, [content()]) : content());
    return () => h(FormModal, { open: true, title: 'Lines', readonly: true }, { default: inside });
  },
});

async function openWindow(props: Record<string, unknown> = {}) {
  const wrapper = mount(ListWindow, {
    props,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })], stubs: { IonModal: IonModalStub, IonPopover: PopoverStub } },
  });
  await settle();
  return wrapper;
}
const body = () => document.querySelector<HTMLElement>('.ep-form-modal__body')!;

beforeEach(() => {
  viewport(true);
  onLoadMore.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
  clearPage();
});

describe('a phone’s list inside a FormModal', () => {
  it('has the window’s body as its scroll host by the time Ionic’s element looks for it', async () => {
    const seen: (Element | null)[] = [];
    const append = Element.prototype.insertBefore;
    vi.spyOn(Element.prototype, 'insertBefore').mockImplementation(function (this: Element, node, before) {
      const added = append.call(this, node, before);
      if (node instanceof Element && node.tagName === 'ION-INFINITE-SCROLL') seen.push(node.closest(`ion-content, .${HOST}`));
      return added as never;
    });
    await openWindow();
    expect(seen).toEqual([body()]);
  });

  it('asks for the next rows by itself when those it has leave the window’s end in view', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600);
    await openWindow();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await settle();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('keeps the box of its own that a window gives it', async () => {
    await openWindow({ wrapper: HOST });
    expect(body().classList.contains(HOST)).toBe(false);
  });

  // The mark also turns on Ionic's keyboard assist for the fields inside: a form without a list stays as it is.
  it('is the only thing that marks the window: a form without a list, or a desk’s paged one, does not', async () => {
    const form = await openWindow({ withTable: false });
    expect(body().classList.contains(HOST)).toBe(false);
    form.unmount();
    viewport(false);
    await openWindow();
    expect(body().classList.contains(HOST)).toBe(false);
  });
});
