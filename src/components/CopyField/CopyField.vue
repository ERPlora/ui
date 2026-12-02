<script setup lang="ts">
// The page shows the toast (`@copied="toastSuccess"`): a toast armed here would outlive the hosts' tests. Without a
// clipboard, or with its permission refused, the value stays on screen to select by hand.
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import { shellLocale } from '../../shell/i18n';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.copyField, es: es.copyField } as const;

const props = defineProps<{
  /** What is copied, shown as it will be pasted. */
  value: string;
  /** Prefix of the parts' test ids: `-url`, `-copy` and `-copy-error`. */
  testid?: string;
}>();

const emit = defineEmits<{
  /** Copied; the confirmation to show, in the person's language. */
  copied: [message: string];
}>();

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);
const failed = shallowRef(false);
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);

watch(
  () => props.value,
  () => {
    failed.value = false;
  },
);

async function copy(): Promise<void> {
  failed.value = false;
  try {
    await navigator.clipboard.writeText(props.value);
  } catch {
    failed.value = true;
    return;
  }
  emit('copied', text.value.copied);
}
</script>

<template>
  <div class="copy-field">
    <div class="copy-field__row">
      <code :data-testid="part('url')">{{ value }}</code>
      <ion-button
        fill="outline"
        :data-testid="part('copy')"
        :aria-label="text.copy"
        :title="text.copy"
        @click="copy"
      >
        <HubIcon
          slot="icon-only"
          name="ion:copy-outline"
        />
      </ion-button>
    </div>
    <p
      v-if="failed"
      class="copy-field__error"
      role="alert"
      :data-testid="part('copy-error')"
    >
      {{ text.failed }}
    </p>
  </div>
</template>

<style scoped>
.copy-field__row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.copy-field__row code {
  flex: 1;
  min-width: 0;
  word-break: break-all;
}
.copy-field__row ion-button {
  flex: none;
  margin: 0;
}
.copy-field__error {
  margin: 4px 0 0;
  color: var(--ion-color-danger);
  font-size: 0.875rem;
}
</style>
