<script setup lang="ts">
// What AppPage puts in its `ion-content`, in a component of its own. Ionic's wrapper calls its slot from a render
// function written by hand, and Vue then compares the page's pieces as a plain list, placing a new one «before the next
// piece»; when that is an open window, which Ionic has moved to `ion-app`, it throws and the page stops answering. Painted
// from a template, each piece is replaced where it is.
defineSlots<{ default?: () => unknown }>();
</script>

<template>
  <slot />
</template>
