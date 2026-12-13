<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import DateTimeField from '../DateTimeField/DateTimeField.vue';
import FormModal from '../FormModal/FormModal.vue';
import { formatDateTime } from '../format/dateTime';
import en from './locales/en.json';
import es from './locales/es.json';
import { instantOf, tomorrowAt, wallClock } from './sendLater';

const props = withDefaults(
  defineProps<{
    /** The business's IANA time zone: the day and the time are picked on its clock. */
    timeZone: string;
    /** «Now»: nothing before it can be picked. */
    now: Date;
    /** The latest instant that can be picked (ISO 8601). */
    max?: string;
    /** A line under the day: why there is a latest instant. */
    notice?: string;
    /** Prefix of the test ids: the dialog's (`-submit`, `-cancel`…) and `-at`, the day and the time. */
    testid?: string;
  }>(),
  { max: undefined, notice: undefined, testid: undefined },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ schedule: [at: string] }>();

const { t, locale } = useI18n({ useScope: 'local', messages: { en, es } });

const latest = computed(() => (props.max ? new Date(props.max) : undefined));
const value = ref('');

function firstValue(): string {
  const start = tomorrowAt(props.now, props.timeZone, '09:00');
  return latest.value && start > latest.value ? '' : wallClock(start, props.timeZone);
}

watch(open, (now) => now && (value.value = firstValue()), { immediate: true });

const problem = computed(() => {
  if (!value.value) return t('inbox.sendLater.missing');
  const at = instantOf(value.value, props.timeZone);
  if (at <= props.now) return t('inbox.sendLater.past');
  if (latest.value && at > latest.value) {
    return t('inbox.sendLater.tooLate', { time: formatDateTime(latest.value, locale.value, { timeZone: props.timeZone }) });
  }
  return '';
});

function schedule(): void {
  if (problem.value) return;
  emit('schedule', instantOf(value.value, props.timeZone).toISOString());
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    size="sm"
    :title="t('inbox.sendLater.label')"
    :submit-label="t('inbox.sendLater.schedule')"
    :submit-disabled="!!problem"
    :submit-hint="problem"
    :testid="testid"
    @submit="schedule"
  >
    <DateTimeField
      v-model="value"
      required
      :label="t('inbox.sendLater.day')"
      :testid="testid ? `${testid}-at` : 'send-later-at'"
      :min="wallClock(now, timeZone)"
      :max="latest && wallClock(latest, timeZone)"
      :helper-text="notice"
    />
  </FormModal>
</template>
