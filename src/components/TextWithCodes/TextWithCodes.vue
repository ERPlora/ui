<script setup lang="ts">
// A text already written, as given, each number joined by a hyphen («20261231-0005») in a box of its own: the browser
// may break a line after a hyphen, and the number goes whole to the next line instead.
//   <h2><TextWithCodes :text="t('invoice.title', { number })" /></h2>
import { computed } from 'vue';

import { textParts } from './textParts';

const props = defineProps<{ text: string }>();

const parts = computed(() => textParts(props.text));
</script>

<template>
  <span
    v-for="(part, at) in parts"
    :key="at"
    :class="{ 'ep-text-whole': part.whole }"
  >{{ part.text }}</span>
</template>
