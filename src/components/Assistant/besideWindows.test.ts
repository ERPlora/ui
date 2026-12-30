// A window of the page (an Ionic modal, such as a form) opened while the assistant's panel is docked beside the screen
// leaves the panel usable: it is marked to leave the panel its width and to let the focus go to the panel. The
// assistant's own windows (its card, its report) stay over everything, and nothing changes on a phone.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { useWindowsBesidePanel } from './besideWindows';

const BESIDE = 'ep-beside-assistant';
const FREE = 'ion-disable-focus-trap';

function windowOfThePage(attributes: Record<string, string> = {}): HTMLElement & { focusTrap?: boolean } {
  const modal = document.createElement('ion-modal');
  for (const [name, value] of Object.entries(attributes)) modal.setAttribute(name, value);
  return document.body.appendChild(modal);
}

const present = (modal: HTMLElement) => modal.dispatchEvent(new CustomEvent('ionModalWillPresent', { bubbles: true, composed: true }));
const marks = (modal: HTMLElement) => [modal.classList.contains(BESIDE), modal.classList.contains(FREE)];

function panelBeside(docked: boolean) {
  const state = ref(docked);
  const wrapper = mount(defineComponent({ setup: () => (useWindowsBesidePanel(state), () => h('aside')) }));
  return { state, wrapper };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('useWindowsBesidePanel', () => {
  it('marks a window of the page that opens beside the docked panel, never one of the assistant', () => {
    panelBeside(true);
    const form = windowOfThePage();
    const card = windowOfThePage({ 'data-testid': 'assistant-confirm' });
    present(form);
    present(card);
    expect([marks(form), marks(card)]).toEqual([
      [true, true],
      [false, false],
    ]);
  });

  it('marks the windows already open when the panel docks, and unmarks them when it closes', async () => {
    const form = windowOfThePage();
    const { state } = panelBeside(false);
    expect(marks(form)).toEqual([false, false]);
    state.value = true;
    await nextTick();
    expect(marks(form)).toEqual([true, true]);
    state.value = false;
    await nextTick();
    expect(marks(form)).toEqual([false, false]);
  });

  it('leaves Ionic its own mark on a window that never traps the focus', async () => {
    const free = windowOfThePage({ class: FREE });
    free.focusTrap = false;
    const { state } = panelBeside(true);
    expect(marks(free)).toEqual([true, true]);
    state.value = false;
    await nextTick();
    expect(marks(free)).toEqual([false, true]);
  });

  it('changes nothing while the panel covers the screen, on a phone, nor once it has gone', () => {
    const { wrapper } = panelBeside(false);
    const form = windowOfThePage();
    present(form);
    expect(marks(form)).toEqual([false, false]);
    const docked = panelBeside(true);
    const other = windowOfThePage();
    present(other);
    docked.wrapper.unmount();
    wrapper.unmount();
    expect(marks(other)).toEqual([false, false]);
    const late = windowOfThePage();
    present(late);
    expect(marks(late)).toEqual([false, false]);
  });
});
