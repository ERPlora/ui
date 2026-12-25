<script setup lang="ts">
// A set of options of which one is chosen with a tap (`ChoiceButton`s: a tip, a length): one group named for a screen
// reader by `label`, its options in rows that share their width, as many to a row as fit at 6.25 rem, so five or six
// options break into even rows instead of leaving one alone on a line. An option is never narrower than its longest
// word: one that needs more takes it from the others of its row, or goes to the next row. Under them (`below`) goes what
// the chosen option opens (an amount to type) or a note. It keeps its own room below, apart from what follows. With
// `slide`, the options stay in one line, each as wide as its words, that slides sideways when they do not fit: one row's
// height where the room is low (a phone's charge sheet, over its keypad), and no room of its own below.
defineProps<{ label: string; slide?: boolean }>();
</script>

<template>
  <div
    class="choice-group"
    :class="{ 'choice-group--slide': slide }"
  >
    <div
      class="choice-group__choices"
      :class="{ 'choice-group__choices--slide': slide }"
      role="group"
      :aria-label="label"
    >
      <slot />
    </div>
    <div
      v-if="$slots.below"
      class="choice-group__below"
    >
      <slot name="below" />
    </div>
  </div>
</template>

<style scoped>
.choice-group {
  display: grid;
  gap: 8px;
  margin-block-end: 12px;
}

/* Three to a row on a phone or in the charge sheet's tender column; one row on a tablet upright. A flex item keeps the
   width of its longest word (its least width is its content's), where a grid column of 6.25 rem cut «Transferencia». */
.choice-group__choices {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.choice-group__choices > :slotted(*) {
  flex: 1 1 6.25rem;
}

.choice-group--slide {
  gap: 4px;
  margin-block-end: 0;
}

.choice-group__choices--slide {
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
}

.choice-group__choices--slide > :slotted(*) {
  flex: 0 0 auto;
}

.choice-group__below {
  display: grid;
  gap: 6px;
}
</style>
