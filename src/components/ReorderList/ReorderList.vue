<script setup lang="ts">
// A strip of rows a person puts in order: the handle drags, «Move up» and «Move down» step one place (the till's
// categories, a menu's courses). It only says the new order (`reorder`, the whole list of ids); the page keeps it
// and paints it back through `items`, so a refused save leaves the order the page holds. The first row's «up» and
// the last row's «down» wait, disabled, and `disabled` locks the whole strip while a save is in flight.
import { IonButton, IonReorder, IonReorderGroup } from '@ionic/vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { tellTheForm } from '../tell-the-form';
import en from './locales/en.json';
import es from './locales/es.json';
import type { ReorderItem } from './types';

const props = withDefaults(
  defineProps<{
    items: readonly ReorderItem[];
    disabled?: boolean;
    /** Prefix of the `data-testid` hooks (`-row-`, `-drag-`, `-label-`, `-up-`, `-down-`, each by id). */
    testid?: string;
    dragLabel?: string;
    upLabel?: string;
    downLabel?: string;
  }>(),
  {
    disabled: false,
    testid: 'reorder-list',
    dragLabel: undefined,
    upLabel: undefined,
    downLabel: undefined,
  },
);
const emit = defineEmits<{ reorder: [ids: string[]] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });

/** The whole list of ids with one row moved from `from` to `to`. */
function moved(list: readonly ReorderItem[], from: number, to: number): string[] {
  const out = [...list];
  const [row] = out.splice(from, 1);
  out.splice(to, 0, row);
  return out.map((item) => item.id);
}

function step(event: Event, index: number, delta: -1 | 1): void {
  const to = index + delta;
  if (props.disabled || to < 0 || to >= props.items.length) return;
  emit('reorder', moved(props.items, index, to));
  tellTheForm(event.target as Element);
}

function onReorder(event: CustomEvent<{ from: number; to: number; complete: (data?: boolean | unknown[]) => unknown }>): void {
  const { from, to } = event.detail;
  // Ionic puts the row back; the page paints the order it keeps.
  event.detail.complete(false);
  if (props.disabled || from === to) return;
  emit('reorder', moved(props.items, from, to));
  tellTheForm(event.target as Element);
}
</script>

<template>
  <ion-reorder-group
    :data-testid="testid"
    :disabled="disabled"
    class="ep-reorder"
    @ion-item-reorder="onReorder"
  >
    <div
      v-for="(item, index) in items"
      :key="item.id"
      class="ep-reorder__row"
      :data-testid="`${testid}-row-${item.id}`"
    >
      <ion-reorder
        :data-testid="`${testid}-drag-${item.id}`"
        :aria-label="dragLabel ?? t('reorderList.drag')"
      />
      <span
        class="ep-reorder__label"
        :data-testid="`${testid}-label-${item.id}`"
      >{{ item.label }}</span>
      <span class="ep-reorder__actions">
        <ion-button
          fill="clear"
          size="small"
          :data-testid="`${testid}-up-${item.id}`"
          v-bind="{ 'aria-label': upLabel ?? t('reorderList.up'), title: upLabel ?? t('reorderList.up') }"
          :disabled="disabled || index === 0"
          @click="step($event, index, -1)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:chevron-up-outline"
          />
        </ion-button>
        <ion-button
          fill="clear"
          size="small"
          :data-testid="`${testid}-down-${item.id}`"
          v-bind="{ 'aria-label': downLabel ?? t('reorderList.down'), title: downLabel ?? t('reorderList.down') }"
          :disabled="disabled || index === items.length - 1"
          @click="step($event, index, 1)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:chevron-down-outline"
          />
        </ion-button>
      </span>
    </div>
  </ion-reorder-group>
</template>

<style scoped>
.ep-reorder {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
.ep-reorder__row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0;
  background: var(--ion-card-background);
  border-bottom: 1px solid var(--ep-border);
}
.ep-reorder__label {
  flex: 1 1 auto;
  min-width: 0;
}
.ep-reorder__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.1rem;
  margin-left: auto;
}
/* A touch target of 44 px on a phone or a tablet, as the tables' actions. */
@media (pointer: coarse), (max-width: 834px) {
  .ep-reorder__actions ion-button {
    min-width: 44px;
    min-height: 44px;
    margin: 0;
  }
}
</style>
