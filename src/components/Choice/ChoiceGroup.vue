<script setup lang="ts">
// A set of options of which one is chosen with a tap (`ChoiceButton`s: a tip, a length): one group named for a screen
// reader by `label`, its options in columns of the same width, as many as fit, so five or six options break into even
// rows instead of leaving one alone on a line. Under them (`below`) goes what the chosen option opens (an amount to
// type) or a note. It keeps its own room below, apart from what follows.
defineProps<{ label: string }>();
</script>

<template>
  <div class="choice-group">
    <div
      class="choice-group__choices"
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

/* Three columns on a phone or in the charge sheet's tender column; one row on a tablet upright. */
.choice-group__choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(6.25rem, 1fr));
  gap: 6px;
}

.choice-group__below {
  display: grid;
  gap: 6px;
}
</style>
