<script setup lang="ts">
// The labels of a cell on one line: the ones that fit and a «+N» for the rest. A label that gives way leaves the screen
// and nothing else: a screen reader still finds it, and the table still measures the column with it.
import { computed, ref } from 'vue';

import { REST_REM, useTagsFit } from './useTagsFit';

const props = withDefaults(
  defineProps<{
    tags: readonly string[];
    /** Every label, on as many lines as they take: under the opened row, or unfolded by a touch. */
    whole?: boolean;
  }>(),
  { whole: false },
);

const list = ref<HTMLElement | null>(null);
const fitting = useTagsFit(list, () => props.tags);
const shown = computed(() => (props.whole ? props.tags.length : Math.min(fitting.value, props.tags.length)));
const rest = computed(() => props.tags.length - shown.value);
</script>

<template>
  <ul
    ref="list"
    :class="['data-table__tags', { 'data-table__tags--whole': whole }]"
  >
    <li
      v-for="(tag, index) in tags"
      :key="`${index}-${tag}`"
      :class="['data-table__tag', { 'data-table__tag--alone': rest > 0 && shown === 1, 'data-table__gave-way': index >= shown }]"
    >
      {{ tag }}
    </li>
    <li
      v-if="rest > 0"
      class="data-table__tag data-table__tag--rest"
      aria-hidden="true"
      :style="{ width: `${REST_REM}rem` }"
    >
      +{{ rest }}
    </li>
  </ul>
</template>

<style scoped>
.data-table__tags { position: relative; display: flex; align-items: center; justify-content: var(--data-table-justify, flex-start); gap: 4px; margin: 0; padding: 0; overflow: hidden; list-style: none; }
.data-table__tags--whole { flex-wrap: wrap; }
.data-table__tag { flex: none; padding: 2px 8px; border-radius: 999px; background: var(--ep-surface-muted); color: var(--color); font-size: 12px; line-height: 1.5; white-space: nowrap; }
.data-table__tag--alone { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.data-table__tag--rest { padding-inline: 0; color: var(--ep-text-muted); font-weight: 600; text-align: center; }
.data-table__tags--whole > .data-table__tag { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
/* While the table measures, the cell holds its labels whole. */
[data-measuring] .data-table__tag--alone { flex: none; }
[data-measuring] .data-table__tag--rest { display: none; }
</style>
