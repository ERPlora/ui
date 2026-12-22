import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import type { SettingsFormOptions } from './settingsForm';
import { setup } from './__tests__/use-settings-form';
import type { FormModalError } from './types';

// A page like Tables': two numbers the server compares (the red warning cannot come before the amber one), known
// there by other names, and a switch outside the range.
interface TimerOut {
  timer_warning_minutes: number;
  timer_critical_minutes: number;
  prompt_guests_on_seat: boolean;
}
interface TimerForm {
  warning: string;
  critical: string;
  prompt: boolean;
}
type TimerIn = Partial<TimerOut>;

const SAVED: TimerOut = { timer_warning_minutes: 15, timer_critical_minutes: 30, prompt_guests_on_seat: true };
const RED_FIRST = 'The red warning cannot come before the amber one.';

const options = (ranges?: SettingsFormOptions<TimerOut, TimerForm>['ranges']): SettingsFormOptions<TimerOut, TimerForm> => ({
  toForm: (settings) => ({
    warning: String(settings.timer_warning_minutes),
    critical: String(settings.timer_critical_minutes),
    prompt: settings.prompt_guests_on_seat,
  }),
  numbers: ['warning', 'critical'],
  server: { warning: { name: 'timer_warning_minutes' }, critical: { name: 'timer_critical_minutes' } },
  ranges,
});
const RANGES = [['warning', 'critical']] as const;

const refusal = (fields?: Record<string, string>): FormModalError => ({
  status: 422,
  code: 'invalid_payload',
  message: fields ? 'Check the highlighted details.' : 'The settings could not be saved.',
  fields,
});

async function refused(fields: Record<string, string> | undefined, ranges: SettingsFormOptions<TimerOut, TimerForm>['ranges'] = RANGES) {
  const page = setup<TimerOut, TimerForm, TimerIn>(options(ranges), SAVED);
  page.form.set('warning', '45');
  page.error.value = refusal(fields);
  await nextTick();
  return page;
}

describe('useSettingsForm: the ends of a range', () => {
  it('changing one end takes away the reason the server said under the other end', async () => {
    const { form } = await refused({ timer_critical_minutes: RED_FIRST });
    form.set('warning', '20');
    expect(form.fieldErrors.value).toEqual({});
  });

  it('either end: the reason under the start goes when the end changes', async () => {
    const { form } = await refused({ timer_warning_minutes: RED_FIRST });
    form.set('critical', '60');
    expect(form.fieldErrors.value).toEqual({});
  });

  it('an end the refusal names for itself takes only its own reason away', async () => {
    const { form } = await refused({ timer_warning_minutes: 'Whole numbers only.', timer_critical_minutes: 'Whole numbers only.' });
    form.set('warning', '20');
    expect(form.fieldErrors.value).toEqual({ timer_critical_minutes: 'Whole numbers only.' });
  });

  it('a field outside the range leaves the reason of its ends', async () => {
    const { form } = await refused({ timer_critical_minutes: RED_FIRST });
    form.set('prompt', false);
    expect(form.fieldErrors.value).toEqual({ timer_critical_minutes: RED_FIRST });
  });

  it('without the range said, the other end changing leaves the reason (two fields are not tied by guess)', async () => {
    const { form } = await refused({ timer_critical_minutes: RED_FIRST }, []);
    form.set('warning', '20');
    expect(form.fieldErrors.value).toEqual({ timer_critical_minutes: RED_FIRST });
  });

  it('the other end is not sent: only the touched fields that differ go', async () => {
    const { form } = await refused({ timer_critical_minutes: RED_FIRST });
    form.set('warning', '20');
    expect(form.changes.value).toEqual({ timer_warning_minutes: 20 });
  });
});
