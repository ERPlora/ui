// QuantityStepper: one less, the figure and one more, for how many of something (a line of a check, a dish of an
// order, an option picked twice). It only says what was asked; the figure shows what the page keeps, so a refused
// quantity puts the field back. Whole units unless `decimals`, where a weight is typed in the reader's language.
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import QuantityStepper from './QuantityStepper.vue';

type Control = HTMLElement & { disabled?: boolean };

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await flushPromises();
  }
}

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const wrapper = mount(QuantityStepper, {
    props: { quantity: 2, testid: 'qty', ...props },
    global: { plugins: [createShellI18n({ locale })] },
    attachTo: document.body,
  });
  await settle();
  const find = (id: string) => wrapper.find(`[data-testid="qty-${id}"]`);
  const field = () => find('field').element as HTMLInputElement;
  const click = async (id: string) => {
    find(id).element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
  };
  /** What a screen reader names a button by: Ionic moves its `aria-label` onto the button in its shadow. */
  const named = (id: string) => find(id).element.shadowRoot?.querySelector('button')?.getAttribute('aria-label');
  return { wrapper, find, field, click, named };
}

async function type(el: HTMLInputElement, value: string) {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
}

const disabled = (el: Element) => (el as Control).disabled;

/** On a page that turns the stepper off while it saves each figure it is asked, as a till's check does; `saved` is the
 *  page done, with the figure it keeps. */
async function onASavingPage(quantity: number, props: Record<string, unknown> = {}) {
  const page: { wrapper?: VueWrapper } = {};
  const m = await setup({ quantity, ...props, onChange: () => void page.wrapper?.setProps({ disabled: true }) });
  page.wrapper = m.wrapper;
  const saved = async (kept: number) => {
    await m.wrapper.setProps({ quantity: kept, disabled: false });
    await settle();
  };
  return { ...m, saved };
}

/** The page turns the stepper off for a reason of its own: neither «−» nor «+» takes a tap. */
async function turnedOff(m: Awaited<ReturnType<typeof setup>>) {
  await m.wrapper.setProps({ disabled: true });
  await settle();
  expect([disabled(m.find('plus').element), disabled(m.find('minus').element)]).toEqual([true, true]);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('QuantityStepper', () => {
  it('one more and one less ask a unit more or less, with their names for a screen reader', async () => {
    const m = await setup({ quantity: '1.000' });
    expect(m.find('plus').element.tagName.toLowerCase()).toBe('ion-button');
    await m.click('plus');
    await m.click('minus');
    expect(m.wrapper.emitted('change')).toEqual([['2'], ['0']]);
    expect([m.named('plus'), m.named('minus')]).toEqual(['One more', 'One less']);
    expect(m.find('field').attributes('aria-label')).toBe('Quantity');
  });

  it('speaks Spanish, and the page may name what it counts', async () => {
    const es = await setup({}, 'es');
    expect([es.named('minus'), es.named('plus')]).toEqual([
      'Uno menos',
      'Uno más',
    ]);
    const named = await setup({ decreaseLabel: 'One less Aioli', increaseLabel: 'One more Aioli', label: 'Aioli' });
    expect(named.named('minus')).toBe('One less Aioli');
    expect(named.find('field').attributes('aria-label')).toBe('Aioli');
  });

  it('waits at its floor and at its ceiling', async () => {
    const low = await setup({ quantity: 1, min: 1, max: 20 });
    expect([disabled(low.find('minus').element), disabled(low.find('plus').element)]).toEqual([true, false]);
    const high = await setup({ quantity: 20, min: 1, max: 20 });
    expect([disabled(high.find('minus').element), disabled(high.find('plus').element)]).toEqual([false, true]);
    await high.click('plus');
    expect(high.wrapper.emitted('change')).toBeUndefined();
  });

  it('takes whole units unless it is told decimals, and a typed figure outside its range goes back', async () => {
    const whole = await setup({ quantity: 2, min: 1, max: 20 });
    expect(whole.field().inputMode).toBe('numeric');
    await type(whole.field(), '2,5');
    await type(whole.field(), '21');
    await type(whole.field(), '0');
    expect(whole.wrapper.emitted('change')).toBeUndefined();
    expect(whole.field().value).toBe('2');
    await type(whole.field(), '7');
    expect(whole.wrapper.emitted('change')).toEqual([['7']]);
  });

  // What fills a field without typing (a paste a browser reports late, an autofill) may say only `change`.
  it('reads what the field holds when it changes, told of each key or not', async () => {
    const whole = await setup({ quantity: 2, min: 1, max: 20 });
    whole.field().value = '7';
    whole.field().dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(whole.wrapper.emitted('change')).toEqual([['7']]);
    const weighed = await setup({ quantity: '0.500', unit: 'kg', decimals: true }, 'es');
    weighed.field().value = '1.250';
    weighed.field().dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(weighed.wrapper.emitted('change')).toBeUndefined();
    expect(weighed.find('doubt').exists()).toBe(true);
    expect(weighed.field().value).toBe('1.250');
  });

  // A whole number has no decimals to mistake them for: «1.000» boxes in Spanish are a thousand, never one.
  it('reads the thousands of a whole figure as the page’s language writes them', async () => {
    const es = await setup({ quantity: 5, max: 9999 }, 'es');
    await type(es.field(), '1.000');
    await type(es.field(), '2.500');
    await type(es.field(), '10.000');
    expect(es.wrapper.emitted('change')).toEqual([['1000'], ['2500']]);
    expect(es.field().value).toBe('5');
    const en = await setup({ quantity: 5 }, 'en');
    await type(en.field(), '1,000');
    expect(en.wrapper.emitted('change')).toEqual([['1000']]);
  });

  it('a figure with decimals that reads two ways stays as typed and says both readings, until it is settled', async () => {
    const m = await setup({ quantity: '0.500', unit: 'kg', decimals: true }, 'es');
    await type(m.field(), '1.250');
    expect(m.wrapper.emitted('change')).toBeUndefined();
    expect(m.field().value).toBe('1.250');
    const doubt = m.find('doubt');
    expect(doubt.text()).toBe('Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.');
    expect(m.field().getAttribute('aria-invalid')).toBe('true');
    expect(m.field().getAttribute('aria-describedby')).toBe(doubt.attributes('id'));
    await type(m.field(), '1.250,5');
    expect(m.wrapper.emitted('change')).toEqual([['1250.5']]);
    expect(m.find('doubt').exists()).toBe(false);
    expect(m.field().getAttribute('aria-invalid')).toBeNull();
  });

  it('a doubt goes once the figure is changed another way', async () => {
    const m = await setup({ quantity: '2', decimals: true }, 'en');
    await type(m.field(), '1,250');
    expect(m.find('doubt').exists()).toBe(true);
    await m.click('plus');
    expect(m.find('doubt').exists()).toBe(false);
    expect(m.wrapper.emitted('change')).toEqual([['3']]);
    expect(m.field().value).toBe('2');
    await type(m.field(), '1,250');
    m.field().value = '1';
    m.field().dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(m.find('doubt').exists()).toBe(false);
  });

  // A till must not charge nor send to the kitchen the figure from before while one typed waits to be settled.
  it('tells the page while it holds a figure that reads two ways, and once it no longer does', async () => {
    const told: boolean[] = [];
    const onUnsettled = (unsettled: boolean) => told.push(unsettled);
    const m = await setup({ quantity: '0.500', unit: 'kg', decimals: true, onUnsettled }, 'es');
    m.field().value = '1.250';
    m.field().dispatchEvent(new Event('change', { bubbles: true }));
    expect(told).toEqual([true]);
    await type(m.field(), '1,25');
    expect(told).toEqual([true, false]);
    await type(m.field(), '1.250');
    await m.click('minus');
    expect(told).toEqual([true, false, true, false]);
    await type(m.field(), '1.250');
    m.wrapper.unmount();
    expect(told).toEqual([true, false, true, false, true, false]);
  });

  // A browser says `change` only when the field holds something else than when it was last left: typed again as it
  // was, the figure in doubt says nothing more, and what goes on from it must still wait.
  it('a figure that reads two ways, typed again as it was, still waits: no `change` follows it', async () => {
    const told: boolean[] = [];
    const onUnsettled = (unsettled: boolean) => told.push(unsettled);
    const m = await setup({ quantity: '0.500', unit: 'kg', decimals: true, onUnsettled }, 'es');
    await type(m.field(), '1.250');
    const doubt = m.find('doubt').text();
    for (const typed of ['1', '1.250']) {
      m.field().value = typed;
      m.field().dispatchEvent(new Event('input', { bubbles: true }));
    }
    await settle();
    expect(m.find('doubt').text()).toBe(doubt);
    expect(told).toEqual([true, false, true]);
    expect(m.wrapper.emitted('change')).toBeUndefined();
  });

  it('a figure that reads two ways stays while the page turns it off and on to save something else', async () => {
    const m = await setup({ quantity: '0.500', unit: 'kg', decimals: true }, 'es');
    await type(m.field(), '1.250');
    await m.wrapper.setProps({ disabled: true });
    await m.wrapper.setProps({ disabled: false });
    expect(m.field().value).toBe('1.250');
    expect(m.find('doubt').exists()).toBe(true);
    expect(m.wrapper.emitted('unsettled')).toEqual([[true]]);
  });

  const OFF_GRID = 'La cantidad no encaja con el escalón del producto (0,001 kg).';

  /** The page asked and refused: off while it saves, back on with the words of the refusal. */
  async function refusedOnASavingPage() {
    const m = await setup({ quantity: '0.532', unit: 'kg', decimals: true }, 'es');
    await type(m.field(), '1,2505');
    await m.wrapper.setProps({ disabled: true });
    await m.wrapper.setProps({ disabled: false, errorText: OFF_GRID });
    await settle();
    return m;
  }

  it('a figure the page refused stays as typed, with the page’s words under it', async () => {
    const m = await refusedOnASavingPage();
    expect(m.wrapper.emitted('change')).toEqual([['1.2505']]);
    expect(m.field().value).toBe('1,2505');
    const words = m.find('error');
    expect(words.text()).toBe(OFF_GRID);
    expect(m.field().getAttribute('aria-invalid')).toBe('true');
    expect(m.field().getAttribute('aria-describedby')).toBe(words.attributes('id'));
    await m.wrapper.setProps({ errorText: '' });
    expect(m.field().value).toBe('0,532');
    expect(m.find('error').exists()).toBe(false);
    expect(m.field().getAttribute('aria-invalid')).toBeNull();
  });

  // Only the page takes its words away: the figure it keeps, typed again, is asked so that it can.
  it('with the page’s words under it, a figure typed is asked even when it is the one the page keeps', async () => {
    const m = await refusedOnASavingPage();
    await type(m.field(), '0,532');
    expect(m.wrapper.emitted('change')).toEqual([['1.2505'], ['0.532']]);
    const step = await refusedOnASavingPage();
    await step.click('plus');
    expect(step.wrapper.emitted('change')).toEqual([['1.2505'], ['1.532']]);
    await step.wrapper.setProps({ disabled: true, errorText: '' });
    await step.wrapper.setProps({ disabled: false, errorText: 'No.' });
    expect(step.field().value).toBe('1,532');
  });

  // In a check on a low phone the stepper's line sits in a box a few lines high, and words that appeared under it fell
  // under the box's foot: what the person just typed and why it is not taken come into view together.
  it('words said under it bring the stepper and its words into view; a figure taken brings nothing', async () => {
    const seen = vi.spyOn(Element.prototype, 'scrollIntoView');
    const m = await setup({ quantity: '0.500', unit: 'kg', decimals: true }, 'es');
    await type(m.field(), '0,8');
    expect(seen).not.toHaveBeenCalled();
    await type(m.field(), '1.250');
    expect(seen.mock.contexts).toEqual([m.wrapper.element]);
    expect(seen).toHaveBeenCalledWith({ block: 'nearest' });
    seen.mockClear();
    await type(m.field(), '1,25');
    await m.wrapper.setProps({ disabled: true });
    await m.wrapper.setProps({ disabled: false, errorText: OFF_GRID });
    await settle();
    expect(seen.mock.contexts).toEqual([m.wrapper.element]);
  });

  it('shows a weight in the reader’s language with its unit, and sends it as the server reads it', async () => {
    const units = await setup({ quantity: '2.000', unit: 'ud', decimals: true });
    expect(units.field().value).toBe('2');
    expect(units.find('unit').exists()).toBe(false);
    const weight = await setup({ quantity: '0.500', unit: 'kg', decimals: true }, 'es');
    expect(weight.field().value).toBe('0,5');
    expect(weight.find('unit').text()).toBe('kg');
    await type(weight.field(), '1,2505');
    await type(weight.field(), '0,5');
    expect(weight.wrapper.emitted('change')).toEqual([['1.2505']]);
  });

  // A till's line of half a kilo: one less of it takes the line out, as one less of a line of one does.
  it('one less of a figure below one unit asks the floor, and one more of one near the ceiling asks the ceiling', async () => {
    const weight = await setup({ quantity: '0.532', unit: 'kg', decimals: true });
    expect(disabled(weight.find('minus').element)).toBe(false);
    await weight.click('minus');
    expect(weight.wrapper.emitted('change')).toEqual([['0']]);
    const high = await setup({ quantity: '19.5', max: 20, decimals: true });
    await high.click('plus');
    expect(high.wrapper.emitted('change')).toEqual([['20']]);
  });

  // A field holds what a person types: four digits ungrouped («1500», where a screen writes «1.500»).
  it('shows a quantity of four digits ungrouped, as typed', async () => {
    const m = await setup({ quantity: '1500.000', decimals: true }, 'es');
    expect(m.field().value).toBe('1500');
  });

  it('once a write settles, the field shows the quantity the page keeps; what is not a quantity goes back', async () => {
    const m = await setup({ quantity: '0.532', unit: 'kg', decimals: true }, 'es');
    await type(m.field(), '1,25');
    await m.wrapper.setProps({ disabled: true });
    await m.wrapper.setProps({ disabled: false });
    expect(m.field().value).toBe('0,532');
    await type(m.field(), 'abc');
    expect(m.field().value).toBe('0,532');
    await m.wrapper.setProps({ quantity: '5.000' });
    expect(m.field().value).toBe('5');
  });

  // A tablet repeats a tap about 0.15 s later, while the till still saves the first figure: whoever taps «+» twice
  // wants two more.
  it('a second tap while the page saves the figure asked still counts, and is asked once the page has saved', async () => {
    const m = await onASavingPage(1);
    await m.click('plus');
    expect(disabled(m.find('plus').element)).toBe(false);
    await m.click('plus');
    expect(m.wrapper.emitted('change')).toEqual([['2']]);
    await m.saved(2);
    expect(m.wrapper.emitted('change')).toEqual([['2'], ['3']]);
    await m.saved(3);
    expect(m.wrapper.emitted('change')).toEqual([['2'], ['3']]);
  });

  it('one less counts the same way while the page saves, and waits at its floor', async () => {
    const m = await onASavingPage(4, { min: 1 });
    await m.click('minus');
    await m.click('minus');
    await m.click('minus');
    expect(disabled(m.find('minus').element)).toBe(true);
    await m.click('minus');
    expect(m.wrapper.emitted('change')).toEqual([['3']]);
    await m.saved(3);
    expect(m.wrapper.emitted('change')).toEqual([['3'], ['1']]);
  });

  it('taps that undo each other while the page saves ask nothing more', async () => {
    const m = await onASavingPage(1);
    await m.click('plus');
    await m.click('plus');
    await m.click('minus');
    await m.saved(2);
    expect(m.wrapper.emitted('change')).toEqual([['2']]);
  });

  it('a first figure refused does not lose the second tap: what was counted is still asked', async () => {
    const m = await onASavingPage(1);
    await m.click('plus');
    await m.click('plus');
    await m.saved(1);
    expect(m.wrapper.emitted('change')).toEqual([['2'], ['3']]);
    await m.saved(3);
    expect(m.field().value).toBe('3');
  });

  it('a counted figure refused is not asked again, and the next tap counts from the one the page keeps', async () => {
    const m = await onASavingPage(1);
    await m.click('plus');
    await m.click('plus');
    await m.saved(2);
    await m.saved(2);
    expect(m.wrapper.emitted('change')).toEqual([['2'], ['3']]);
    expect(m.field().value).toBe('2');
    await m.click('minus');
    expect(m.wrapper.emitted('change')).toEqual([['2'], ['3'], ['1']]);
  });

  it('turned off by the page for anything but the figure it asked, it takes no tap', async () => {
    const m = await setup({ quantity: 1 });
    await m.click('plus');
    await m.wrapper.setProps({ quantity: 2 });
    await turnedOff(m);
  });

  it('once the page has saved what it asked, turned off for another reason it takes no tap', async () => {
    const m = await onASavingPage(1);
    await m.click('plus');
    await m.saved(2);
    await turnedOff(m);
  });

  it('can be locked while a write is in flight', async () => {
    const m = await setup({ disabled: true });
    expect([disabled(m.find('plus').element), disabled(m.find('minus').element), m.field().disabled]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('one more and one less tell the form around it that something changed, as a typed figure does', async () => {
    const s = await setup({ quantity: 1, min: 1 });
    let heard = 0;
    s.wrapper.element.parentElement!.addEventListener('input', () => (heard += 1));
    await s.click('plus');
    expect(heard).toBe(1);
    await s.click('minus');
    expect(heard).toBe(1); // At its floor: nothing changed.
  });
});
