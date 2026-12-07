<script setup lang="ts">
import { IonButton, IonSkeletonText } from '@ionic/vue';

import EmptyState from '../EmptyState/EmptyState.vue';
import InlineFeedback from '../InlineFeedback/InlineFeedback.vue';
import { DATA_TABLE_ICONS } from './model';

interface StateLabels {
  loading: string;
  errorTitle: string;
  empty: string;
  retry: string;
  reset: string;
}

withDefaults(
  defineProps<{
    kind: 'loading' | 'error' | 'empty';
    labels: StateLabels;
    errorReason?: string;
    canReset?: boolean;
    testid?: string;
  }>(),
  { errorReason: '', canReset: false, testid: undefined },
);

const emit = defineEmits<{ retry: []; reset: [] }>();
defineSlots<{ empty?: () => unknown }>();
</script>

<template>
  <div
    v-if="kind === 'loading'"
    class="data-table__loading"
    role="status"
    data-role="loading"
    :data-testid="testid ? `${testid}-loading` : undefined"
  >
    <span class="data-table__loading-label">{{ labels.loading }}</span>
    <table
      class="data-table__skeleton-table"
      aria-hidden="true"
    >
      <colgroup><col><col style="width: 30%"></colgroup>
      <thead class="data-table__skeleton-head">
        <tr>
          <th
            v-for="n in 2"
            :key="n"
            scope="col"
          >
            <ion-skeleton-text
              animated
              class="data-table__skeleton-line"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="n in 6"
          :key="n"
          class="data-table__skeleton-row"
        >
          <th scope="row">
            <ion-skeleton-text
              animated
              class="data-table__skeleton-line"
            />
          </th>
          <td>
            <ion-skeleton-text
              animated
              class="data-table__skeleton-line"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div
    v-else-if="kind === 'error'"
    class="data-table__error"
    data-role="load-error"
  >
    <InlineFeedback
      tone="danger"
      :heading="labels.errorTitle"
    >
      <span
        v-if="errorReason"
        class="data-table__error-reason"
      >{{ errorReason }}</span>
      <template #actions>
        <ion-button
          size="small"
          data-role="load-error-retry"
          :data-testid="testid ? `${testid}-retry` : undefined"
          @click="emit('retry')"
        >
          {{ labels.retry }}
        </ion-button>
      </template>
    </InlineFeedback>
  </div>
  <div
    v-else
    class="data-table__empty"
  >
    <slot name="empty">
      <EmptyState
        :icon="DATA_TABLE_ICONS.empty"
        :heading="labels.empty"
      >
        <ion-button
          v-if="canReset"
          fill="clear"
          data-role="no-matches-reset"
          :data-testid="testid ? `${testid}-show-all` : undefined"
          @click="emit('reset')"
        >
          {{ labels.reset }}
        </ion-button>
      </EmptyState>
    </slot>
  </div>
</template>

<style scoped>
/* Room in the table for the library's notices; the boxes are theirs. `safe`: one taller than its room starts at
   the top, where the scroll reaches it, instead of running over the toolbar. */
.data-table__empty, .data-table__error, .data-table__loading { display: flex; flex-direction: column; justify-content: safe center; padding: 2rem 1rem; }
/* A page's own empty notice sits in the middle; the failed load's notice keeps the full width. */
.data-table__empty { align-items: center; }
.data-table__loading { align-items: stretch; padding: 0; }
.data-table__empty ion-button, .data-table__error ion-button { min-height: 44px; }
.data-table__loading-label { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.data-table__skeleton-table { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
.data-table__skeleton-table th, .data-table__skeleton-table td { height: 60px; padding: 6px 8px; text-align: start; }
.data-table__skeleton-head { background: var(--ep-surface-muted); }
.data-table__skeleton-head th { height: 48px; border-bottom: 1px solid var(--border-color); }
.data-table__skeleton-row { border-bottom: 1px solid var(--border-color-soft); }
.data-table__skeleton-row > th, .data-table__skeleton-row > td { border-bottom: 1px solid var(--border-color-soft); }
.data-table__skeleton-table ion-skeleton-text { display: block; width: 100%; height: 12px; margin: 0; border-radius: 6px; }
</style>
