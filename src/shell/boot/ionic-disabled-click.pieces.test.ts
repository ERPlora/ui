// The whole class, through every piece of the library whose button runs an action: a FormModal's «Save» (and so a
// ConfirmDialog's confirmation), a DataTable row action, with `loading` or left on while it runs, and a settings page's
// «Save». With the shell's guard, as a tablet does it: a double tap 0.15 s apart whose second tap the page attends once
// the action is done. The action goes out once; a tap after a double tap starts it again.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Component, nextTick, shallowRef } from 'vue';

import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.vue';
import { mountTable, viewport } from '../../components/DataTable/__tests__/harness';
import { DOUBLE_TAP_MS } from '../../components/DataTable/useDoubleTapShield';
import { mountModal } from '../../components/FormModal/__tests__/form-modal';
import SettingsFormFooter from '../../components/FormModal/SettingsFormFooter.vue';
import QuantityStepper from '../../components/QuantityStepper/QuantityStepper.vue';
import { createShellI18n } from '../i18n';
import { stopClicksOnDisabledButtons } from './ionic-disabled-click';

vi.mock('@ionic/vue', async (importOriginal) =>
  (await import('../../components/FormModal/__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal),
);

/** A piece mounted with an action behind its button: how many times it ran, and the end of the one running. */
interface Piece {
  button(): HTMLElement & { disabled?: boolean };
  runs(): number;
  finish(): Promise<void>;
}

const mounted: VueWrapper[] = [];
let release: () => void = () => undefined;

beforeEach(() => {
  viewport(false);
  release = stopClicksOnDisabledButtons(document);
});

afterEach(() => {
  release();
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** A dialog whose page runs its command on `submit` and passes `pending` back, as every page does. */
function dialog(component: 'FormModal' | 'ConfirmDialog'): Piece {
  let runs = 0;
  const props = { open: true, title: 'Remove the price of Soda?', pending: false };
  const onRun = () => {
    runs += 1;
    void wrapper.setProps({ pending: true });
  };
  const wrapper =
    component === 'FormModal'
      ? mountModal({ ...props, onSubmit: onRun })
      : mount(ConfirmDialog as Component, {
          props: { ...props, confirmLabel: 'Remove price', 'onUpdate:open': () => undefined, onConfirm: onRun },
          attachTo: document.body,
          global: { plugins: [createShellI18n({ locale: 'en' })] },
        });
  mounted.push(wrapper);
  return {
    button: () => wrapper.get('.ep-form-modal__submit').element as HTMLElement,
    runs: () => runs,
    finish: async () => {
      await wrapper.setProps({ pending: false });
    },
  };
}

/** A printer's row with «Test», `loading` while its test goes, as Printing → Printers has it; without `loading`, a report's
 *  «Duplicate», whose button never turns off. */
function rowAction({ loading }: { loading: boolean }): Piece {
  let runs = 0;
  const testing = shallowRef(false);
  const wrapper = mountTable(
    {
      rows: [{ id: '1', name: 'Till' }],
      columns: [{ key: 'name', label: 'Name' }],
      testid: 'printers',
      actions: [{ id: 'test', label: 'Test', icon: 'receipt-outline', ...(loading ? { loading: () => testing.value } : {}) }],
      onAction: () => {
        runs += 1;
        testing.value = true;
      },
    },
    { attachTo: document.body },
  );
  mounted.push(wrapper);
  return {
    button: () => wrapper.get('[data-testid="printers-row-1-test"]').element as HTMLElement,
    runs: () => runs,
    finish: async () => {
      testing.value = false;
    },
  };
}

/** A settings page's «Save», off while `useSettingsForm` saves. */
function settingsSave(): Piece {
  let runs = 0;
  const pending = shallowRef(false);
  const settings = {
    saved: shallowRef(false),
    dirty: shallowRef(true),
    pending,
    showsError: shallowRef(false),
    error: shallowRef(null),
    save: async () => {
      runs += 1;
      pending.value = true;
    },
  };
  const wrapper = mount(SettingsFormFooter as Component, {
    props: { settings, testid: 'settings', saveLabel: 'Save', savedLabel: 'Saved' },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
  mounted.push(wrapper);
  return {
    button: () => wrapper.get('[data-testid="settings-save"]').element as HTMLElement,
    runs: () => runs,
    finish: async () => {
      pending.value = false;
    },
  };
}

/** A tap on `el` touched at `at` (`timeStamp`), whenever the page gets to it. */
function tap(el: Element, at: number): void {
  const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 });
  Object.defineProperty(event, 'timeStamp', { value: at });
  el.dispatchEvent(event);
}

/** Each piece, and whether it turns its button off while the action runs. */
const PIECES: Array<[string, () => Piece, boolean]> = [
  ['FormModal «Save»', () => dialog('FormModal'), true],
  ['ConfirmDialog confirmation', () => dialog('ConfirmDialog'), true],
  ['DataTable row action with loading', () => rowAction({ loading: true }), true],
  ['DataTable row action without loading, its button left on', () => rowAction({ loading: false }), false],
  ['SettingsFormFooter «Save»', settingsSave, true],
];

describe('a double tap on a button that runs an action, the second tap attended once the action is done', () => {
  it.each(PIECES)('%s runs the action once', async (_name, make, turnsOff) => {
    const piece = make();
    await settle();
    tap(piece.button(), 1000);
    await settle();
    expect(piece.button().disabled === true, 'the piece turns its button off while the action runs').toBe(turnsOff);
    await piece.finish();
    await settle();
    expect(piece.button().disabled).not.toBe(true);

    tap(piece.button(), 1150);
    await settle();
    expect(piece.runs()).toBe(1);

    tap(piece.button(), 1000 + DOUBLE_TAP_MS);
    await settle();
    expect(piece.runs()).toBe(2);
  });
});

/** A `QuantityStepper` on a page that turns it off while it saves each figure, as the till does: what it was asked, one
 *  of its buttons and the page done, with the figure it keeps. */
function stepperOnASavingPage(button: 'minus' | 'plus', props: { quantity: number; min?: number }) {
  const asked: string[] = [];
  const wrapper = mount(QuantityStepper as Component, {
    props: {
      ...props,
      onChange: (quantity: string) => {
        asked.push(quantity);
        void wrapper.setProps({ disabled: true });
      },
    },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
  mounted.push(wrapper);
  const el = wrapper.get(`[data-testid="quantity-stepper-${button}"]`).element as HTMLElement & { disabled?: boolean };
  const saved = async (quantity: number) => {
    await wrapper.setProps({ quantity, disabled: false });
    await settle();
  };
  return { asked, wrapper, el, saved };
}

describe('a quick repeat on a control tapped again on purpose', () => {
  it('a QuantityStepper whose page turns it off while each figure is saved, as the till does, counts every tap', async () => {
    const { asked, wrapper, el: plus, saved } = stepperOnASavingPage('plus', { quantity: 1 });
    tap(plus, 1000);
    await settle();
    expect(wrapper.props('disabled')).toBe(true);
    tap(plus, 1150);
    await settle();
    await saved(2);
    tap(plus, 1450);
    await saved(3);
    expect(asked).toEqual(['2', '3', '4']);
  });

  it('a QuantityStepper at its floor turns «−» off by itself; on again when the page refuses the figure, a quick tap counts', async () => {
    const { asked, el: minus, saved } = stepperOnASavingPage('minus', { quantity: 2, min: 1 });
    tap(minus, 1000);
    await settle();
    expect(minus.disabled).toBe(true);
    await saved(2);
    tap(minus, 1300);
    expect(asked).toEqual(['1', '1']);
  });
});
