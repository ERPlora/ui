<script setup lang="ts">
// The address on view is the record's own: its page, or the list with `open=<id>&modal=record` when it is a window over
// the list. A bar action (TopbarButton), so in the bar «⋮» of a narrow page it is a row like the others.
import { computed } from 'vue';

import { shellLocale } from '../../shell/i18n';
import { toastError, toastSuccess } from '../../shell/toast';
import TopbarButton from '../../shell/TopbarButton.vue';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.copyLinkButton, es: es.copyLinkButton } as const;

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(window.location.href);
  } catch {
    toastError(text.value.failed);
    return;
  }
  toastSuccess(text.value.copied);
}
</script>

<template>
  <TopbarButton
    icon="ion:link-outline"
    :label="text.copy"
    @press="copy"
  />
</template>
