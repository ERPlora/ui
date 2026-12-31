<script setup lang="ts">
// The words of a title as given, each number joined by a hyphen («20261231-0005») in a box of its own: the browser may
// break a line after a hyphen, and the number goes whole to the next line instead.
import { computed } from 'vue';

import { titleParts } from './titleParts';

const props = defineProps<{ text: string }>();

const parts = computed(() => titleParts(props.text));
</script>

<template>
  <span
    v-for="(part, at) in parts"
    :key="at"
    :class="{ 'ep-title-text__whole': part.whole }"
  >{{ part.text }}</span>
</template>

<style scoped>
/* As wide as the line at most: only a number wider than the line breaks inside. */
.ep-title-text__whole {
  display: inline-block;
  max-width: 100%;
}
</style>
