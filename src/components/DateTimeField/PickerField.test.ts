// The field DateField and TimeField share: read-only and outlined like the other fields of a form, showing the value
// as the person reads it, and opening Ionic's own picker (ion-datetime) in a popover in the middle of the screen.
import { afterEach, describe, expect, it } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import { SKIP_SCROLL_ASSIST } from '../scroll-assist';
import { type Control, mountPicker, settle } from './__tests__/pickers';
import PickerField from './PickerField.vue';

const BASE = {
  label: 'Day',
  testid: 'day',
  text: '11/23/2026',
  icon: 'ion:calendar-outline',
  presentation: 'date',
  value: '2026-11-23',
};

function setup(props: Record<string, unknown> = {}, locale = 'en') {
  return mountPicker(PickerField, { ...BASE, ...props }, locale);
}

/** What a form around the field hears from now on: the native `input` events. */
function inputsHeard(): Event[] {
  const heard: Event[] = [];
  document.body.addEventListener('input', (event) => heard.push(event));
  return heard;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('PickerField: closed', () => {
  it('is an outlined md field with its label and the value as read, which no keyboard edits', async () => {
    const s = await setup({ name: 'start' });
    const field = s.input();
    expect([field.props('label'), field.props('fill'), field.attributes('mode'), field.props('labelPlacement')]).toEqual([
      'Day',
      'outline',
      'md',
      'floating',
    ]);
    expect([s.control().value, s.control().readonly, s.control().name]).toEqual(['11/23/2026', true, 'start']);
    // Ionic moves the host's `aria-*` onto its native input, where a screen reader meets it.
    expect(s.control().querySelector('input')?.getAttribute('aria-haspopup')).toBe('dialog');
    const icon = s.wrapper.findComponent(HubIcon);
    expect([icon.props('name'), icon.attributes('slot'), icon.attributes('aria-hidden')]).toEqual(['ion:calendar-outline', 'end', 'true']);
    expect(s.isOpen()).toBe(false);
  });

  it('says the error under it, marked as Ionic paints it, and its help otherwise', async () => {
    const s = await setup({ helperText: 'The first day' });
    expect([s.control().helperText, s.field().classes()]).toEqual(['The first day', expect.not.arrayContaining(['ion-invalid'])]);
    await s.wrapper.setProps({ errorText: 'That day is closed.' });
    expect(s.control().errorText).toBe('That day is closed.');
    expect(s.field().classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
  });
});

describe('PickerField: compact, in a row of controls', () => {
  it('paints no outline nor label (its label is its accessible name) and reads its placeholder while empty', async () => {
    const s = await setup({ compact: true, placeholder: 'From', text: '' });
    const control = s.control();
    expect([control.label, control.fill, control.placeholder]).toEqual([undefined, undefined, 'From']);
    // A floating placement hides an empty field, placeholder included, under a label it no longer paints.
    expect(control.labelPlacement).toBe('start');
    expect(control.querySelector('input')?.getAttribute('aria-label')).toBe('Day');
    await s.tap();
    expect(s.isOpen()).toBe(true);
  });

  it('a field of a form keeps its outline and label, with no placeholder', async () => {
    const control = (await setup()).control();
    expect([control.label, control.fill, control.placeholder]).toEqual(['Day', 'outline', undefined]);
  });
});

describe('PickerField: opening the picker', () => {
  it('a tap opens ion-datetime in a popover anchored to nothing, which Ionic shows whole in the middle of the screen', async () => {
    const s = await setup();
    await s.tap();
    expect(s.isOpen()).toBe(true);
    expect([s.popover().props('event'), s.popover().attributes('trigger')]).toEqual([undefined, undefined]);
    expect(s.picker().props()).toMatchObject({ presentation: 'date', value: '2026-11-23', locale: 'en', firstDayOfWeek: 0 });
  });

  it('Enter, Space and the down arrow open it from the keyboard; Tab and letters do not', async () => {
    for (const key of ['Enter', ' ', 'ArrowDown']) {
      const s = await setup();
      const event = await s.press(key);
      expect([key, s.isOpen(), event.defaultPrevented]).toEqual([key, true, true]);
      s.wrapper.unmount();
    }
    const s = await setup();
    await s.press('Tab');
    await s.press('a');
    expect(s.isOpen()).toBe(false);
  });

  it('a disabled field opens nothing', async () => {
    const s = await setup({ disabled: true });
    expect(s.control().disabled).toBe(true);
    await s.tap();
    await s.press('Enter');
    expect(s.isOpen()).toBe(false);
  });

  it('offers Done, Cancel and Clear in the app language, Clear only when the field may be empty', async () => {
    const s = await setup();
    await s.tap();
    expect(s.picker().props()).toMatchObject({
      showDefaultButtons: true,
      showClearButton: true,
      doneText: 'Done',
      cancelText: 'Cancel',
      clearText: 'Clear',
    });
    const required = await setup({ required: true });
    expect(required.control().required).toBe(true);
    await required.tap();
    expect(required.picker().props('showClearButton')).toBe(false);
  });

  it('in Spanish: its buttons, the calendar language and a week from Monday', async () => {
    const s = await setup({}, 'es');
    await s.tap();
    expect(s.picker().props()).toMatchObject({ doneText: 'Aceptar', cancelText: 'Cancelar', clearText: 'Borrar', locale: 'es', firstDayOfWeek: 1 });
  });

  it('hands the picker its bounds and its minutes', async () => {
    const bounds = { min: '2026-11-21T09:00', max: '2026-11-21T18:00' };
    const s = await setup({ presentation: 'time', value: '2026-11-21T10:00', ...bounds, minuteValues: '0,30' });
    await s.tap();
    expect(s.picker().props()).toMatchObject({ presentation: 'time', ...bounds, minuteValues: '0,30', preferWheel: true });
  });

  it('opens empty on no value', async () => {
    const s = await setup({ value: '' });
    await s.tap();
    expect((s.picker().element as Control).value).toBeUndefined();
  });
});

describe('PickerField: tapped with a finger', () => {
  it('asks Ionic, each time it takes the focus and before Ionic hears of it, to leave the field where it is', async () => {
    const s = await setup();
    const input = s.control().querySelector('input')!;
    const left: boolean[] = [];
    // Ionic's scroll assist listens on the ion-input, and takes the mark away once read.
    s.control().addEventListener('focusin', () => {
      left.push(input.hasAttribute(SKIP_SCROLL_ASSIST));
      input.removeAttribute(SKIP_SCROLL_ASSIST);
    });
    input.focus();
    input.blur();
    input.focus();
    expect(left).toEqual([true, true]);
  });
});

describe('PickerField: what the picker answers', () => {
  it('Done hands the value on and tells the form around it, as a typed field does', async () => {
    const s = await setup();
    const heard = inputsHeard();
    await s.tap();
    await s.choose('2026-12-01T10:00:00');
    expect(s.wrapper.emitted('pick')).toEqual([['2026-12-01T10:00:00']]);
    expect(heard.map((event) => event.target)).toEqual([s.field().element]);
  });

  it('Clear empties the field and closes the picker', async () => {
    const s = await setup();
    await s.tap();
    await s.choose(undefined);
    expect(s.wrapper.emitted('pick')).toEqual([[null]]);
    expect(s.isOpen()).toBe(false);
  });

  it('Done closes the picker, on a day and on a time', async () => {
    for (const presentation of ['date', 'time']) {
      const s = await setup({ presentation, value: '2026-11-23T10:00' });
      await s.tap();
      await s.choose('2026-11-23T10:30:00');
      expect([presentation, s.isOpen()]).toEqual([presentation, false]);
      s.wrapper.unmount();
    }
  });

  it('once Ionic begins closing it (outside, Escape), another tap opens a picker that its going away does not close', async () => {
    const s = await setup();
    await s.tap();
    s.popover().vm.$emit('willDismiss', { detail: { role: 'backdrop' } });
    await s.wrapper.vm.$nextTick();
    expect(s.isOpen()).toBe(false);
    expect(s.wrapper.emitted('pick')).toBeUndefined();
    await s.tap();
    s.popover().vm.$emit('didDismiss', { detail: { role: 'backdrop' } });
    await s.wrapper.vm.$nextTick();
    expect(s.isOpen()).toBe(true);
  });

  it('a tap right after choosing opens a picker that the last one going away does not close', async () => {
    const s = await setup({ value: '2026-11-23' });
    await s.tap();
    await s.choose('2026-11-24');
    expect(s.isOpen()).toBe(false);
    await s.tap();
    s.popover().vm.$emit('didDismiss', { detail: { role: undefined } });
    await s.wrapper.vm.$nextTick();
    expect(s.isOpen()).toBe(true);
  });
});

describe('PickerField: a tapped day', () => {
  /** Taps what `selector` finds in the open picker, Ionic's own control. */
  async function tapIn(s: Awaited<ReturnType<typeof setup>>, selector: string) {
    const root = s.picker().element.shadowRoot as ShadowRoot;
    (root.querySelector(selector) as HTMLElement).click();
    await settle();
  }
  const dayOf = (day: number) => `.calendar-day[data-month="11"][data-day="${day}"]`;

  it('is the value at once, tells the form around the field and closes the picker', async () => {
    const s = await setup();
    const heard = inputsHeard();
    await s.tap();
    await tapIn(s, dayOf(25));
    expect(s.wrapper.emitted('pick')).toEqual([[expect.stringMatching(/^2026-11-25(T|$)/)]]);
    expect(heard.map((event) => event.target)).toEqual([s.field().element]);
    expect(s.isOpen()).toBe(false);
  });

  it('is the value of a field that had none', async () => {
    const s = await setup({ value: '', text: '', min: '2026-11-01', max: '2026-11-30' });
    await s.tap();
    await tapIn(s, dayOf(25));
    expect(s.wrapper.emitted('pick')).toEqual([[expect.stringMatching(/^2026-11-25(T|$)/)]]);
    expect(s.isOpen()).toBe(false);
  });

  it('is kept when it was the day of the field already', async () => {
    const s = await setup();
    await s.tap();
    await tapIn(s, dayOf(23));
    expect(s.wrapper.emitted('pick')).toEqual([[expect.stringMatching(/^2026-11-23(T|$)/)]]);
    expect(s.isOpen()).toBe(false);
  });

  it('is nothing while it is out of the bounds', async () => {
    const s = await setup({ min: '2026-11-20', max: '2026-11-28' });
    await s.tap();
    await tapIn(s, dayOf(29));
    expect([s.wrapper.emitted('pick'), s.isOpen()]).toEqual([undefined, true]);
  });

  it('is the only tap that chooses: the arrows, the months and years and the gaps of the grid choose nothing', async () => {
    const s = await setup();
    await s.tap();
    for (const other of ['.calendar-next-prev ion-button', '.calendar-month-year-toggle', '.calendar-day-padding', '.calendar-days-of-week']) await tapIn(s, other);
    expect([s.wrapper.emitted('pick'), s.isOpen()]).toEqual([undefined, true]);
  });

  it('a wheel of the time waits for Done', async () => {
    const s = await setup({ presentation: 'time', value: '2026-11-23T10:00' });
    await s.tap();
    await tapIn(s, 'ion-picker-column-option:not(.option-active)');
    expect([s.wrapper.emitted('pick'), s.isOpen()]).toEqual([undefined, true]);
  });
});

describe('PickerField: the arrows of the calendar', () => {
  it('hold a quick second tap on an arrow, before Ionic sees it, while the calendar slides to the month of the first', async () => {
    const s = await setup();
    await s.tap();
    const next = (s.picker().element.shadowRoot as ShadowRoot).querySelector('[part~="next-button"]') as HTMLElement;
    let reached = 0;
    next.addEventListener('click', () => reached++);
    next.click();
    next.click();
    expect(reached).toBe(1);
  });
});
