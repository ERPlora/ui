<script setup lang="ts">
// The strip of figures over a list: a named group of pressable figure cards in one compact row (stat-card.css,
// `ep-stat-grid--strip`; on a phone, one under another). The figure the list shows is pressed; pressing another asks the
// page to pick it, pressing the picked one again to pick none. Loading and error are the strip's: every card shows them,
// and their Retry asks the page once.
//   <StatStrip :label="t('invoices.totals')" :figures="figures" :picked="picked" :loading="loading" :error="failed"
//              testid="invoice-list-figures" @pick="pickStatus" @retry="retry" />
import StatCard from '../StatCard/StatCard.vue';
import type { StatStripFigure } from './types';

const props = withDefaults(
  defineProps<{
    /** The group's name for a screen reader («Totals of the list»). */
    label: string;
    figures: readonly StatStripFigure[];
    /** The key of the figure the list shows; none when it shows another thing. */
    picked?: string | null;
    loading?: boolean;
    error?: boolean;
    /** The strip's test id; each card's is `<testid>-<key>`. */
    testid?: string;
  }>(),
  { picked: null, loading: false, error: false, testid: undefined },
);

const emit = defineEmits<{ pick: [key: string | null]; retry: [] }>();

function press(key: string): void {
  emit('pick', key === props.picked ? null : key);
}
</script>

<template>
  <div
    class="ep-stat-grid ep-stat-grid--strip"
    role="group"
    :aria-label="label"
    :data-testid="testid"
  >
    <StatCard
      v-for="figure in figures"
      :key="figure.key"
      :label="figure.label"
      :value="figure.value"
      :note="figure.note"
      :icon="figure.icon"
      :tone="figure.tone"
      :pressed="figure.key === picked"
      :loading="loading"
      :error="error"
      :testid="testid ? `${testid}-${figure.key}` : undefined"
      @press="press(figure.key)"
      @retry="emit('retry')"
    />
  </div>
</template>
