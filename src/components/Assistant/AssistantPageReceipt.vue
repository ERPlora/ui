<script setup lang="ts">
// What a page tool left under the answer (`pageReply`): a line with its icon and the host's sentence that unfolds the
// links it names. A link opens its screen through the panel (`go`), only if the app serves it.
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { formatDateTime } from '../format/dateTime';
import type { AssistantPageReceipt } from './pageReply';

const props = defineProps<{
  receipt: AssistantPageReceipt;
  screenExists: (path: string) => boolean;
}>();
const emit = defineEmits<{ go: [path: string] }>();

const { t, locale } = useI18n({ useScope: 'global' });
const listId = useId();
const open = ref(false);

const links = computed(() => (props.receipt.links ?? []).map((link) => ({ ...link, served: props.screenExists(link.path) })));
const text = computed(() => {
  const count = links.value.length;
  return t(props.receipt.key, { count, ...props.receipt.values }, count);
});
const dayOf = (date: string | undefined) => formatDateTime(date, locale.value, { only: 'day' });

function go(event: MouseEvent, path: string): void {
  event.preventDefault();
  emit('go', path);
}
</script>

<template>
  <div
    class="assistant-page-receipt"
    data-testid="assistant-page-receipt"
  >
    <button
      v-if="links.length"
      type="button"
      class="assistant-page-receipt-line"
      data-testid="assistant-page-receipt-toggle"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="listId"
      @click="open = !open"
    >
      <HubIcon :name="receipt.icon" />
      <span class="assistant-page-receipt-text">{{ text }}</span>
      <HubIcon :name="open ? 'ion:chevron-up-outline' : 'ion:chevron-down-outline'" />
    </button>
    <p
      v-else
      class="assistant-page-receipt-line"
    >
      <HubIcon :name="receipt.icon" />
      <span class="assistant-page-receipt-text">{{ text }}</span>
    </p>
    <ul
      v-if="open"
      :id="listId"
      class="assistant-page-receipt-links"
      data-testid="assistant-page-receipt-links"
    >
      <li
        v-for="(link, index) in links"
        :key="index"
      >
        <component
          :is="link.served ? 'a' : 'span'"
          class="assistant-page-receipt-link"
          data-testid="assistant-page-receipt-link"
          :href="link.served ? link.path : undefined"
          @click="link.served && go($event, link.path)"
        >
          <HubIcon
            v-if="link.icon"
            :name="link.icon"
          />
          <span class="assistant-page-receipt-title">{{ link.title }}</span> <small v-if="link.date">{{ dayOf(link.date) }}</small>
        </component>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.assistant-page-receipt {
  align-self: stretch;
  font-size: 0.8125rem;
}
.assistant-page-receipt-line {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: var(--ep-touch-min);
  margin: 0;
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--ep-text-muted);
  font: inherit;
  text-align: start;
}
button.assistant-page-receipt-line {
  cursor: pointer;
}
button.assistant-page-receipt-line:focus-visible,
a.assistant-page-receipt-link:focus-visible {
  outline: none;
  box-shadow: var(--ep-focus-ring);
}
.assistant-page-receipt-line :deep(ion-icon) {
  flex: none;
  font-size: 1rem;
}
.assistant-page-receipt-text {
  flex: 1 1 auto;
  min-width: 0;
}
.assistant-page-receipt-links {
  margin: 0;
  padding: 0 0 0 24px;
  list-style: none;
}
.assistant-page-receipt-link {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--ep-touch-min);
  padding: 0 4px;
  color: var(--ep-primary-text);
  font-weight: 600;
  text-decoration: none;
}
span.assistant-page-receipt-link {
  color: var(--ep-text-muted);
}
.assistant-page-receipt-link :deep(ion-icon) {
  flex: none;
  font-size: 1rem;
}
a .assistant-page-receipt-title {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.assistant-page-receipt-title {
  flex: 1 1 auto;
  min-width: 0;
}
.assistant-page-receipt-link small {
  flex: none;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 500;
}
</style>
