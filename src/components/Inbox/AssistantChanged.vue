<script setup lang="ts">
// What the assistant just changed, marked over the text for a moment. The box it goes over places it and gives it the
// type of its textarea; in a box that scrolls it opens at the change.
import { computed, onMounted, useTemplateRef, watch } from 'vue';

const props = defineProps<{ text: string; changed: { start: number; end: number } | null; testid?: string }>();

const layer = useTemplateRef<HTMLElement>('layer');
const mark = useTemplateRef<HTMLElement>('mark');
const marked = computed(() => {
  const { text, changed } = props;
  if (!changed || changed.end > text.length || changed.start >= changed.end) return null;
  return { before: text.slice(0, changed.start), part: text.slice(changed.start, changed.end), after: text.slice(changed.end) };
});

function showIt(): void {
  if (!layer.value || !mark.value) return;
  layer.value.scrollTop = Math.max(0, mark.value.offsetTop + mark.value.offsetHeight - layer.value.clientHeight);
}
onMounted(showIt);
watch(marked, showIt, { flush: 'post' });
</script>

<template>
  <div
    v-if="marked"
    ref="layer"
    :key="`${changed?.start}-${changed?.end}-${text.length}`"
    class="assistant-changed"
    aria-hidden="true"
    :data-testid="testid && `${testid}-changed`"
  >
    <span>{{ marked.before }}</span><mark ref="mark">{{ marked.part }}</mark><span>{{ marked.after }}</span>
  </div>
</template>

<style scoped>
.assistant-changed {
  position: absolute;
  z-index: 3;
  color: var(--ion-text-color);
  font-family: var(--ion-font-family, inherit);
  line-height: normal;
  white-space: pre-wrap;
  word-break: break-word;
  pointer-events: none;
  animation: assistant-changed 0.6s ease 4s forwards;
}
.assistant-changed mark {
  border-radius: 3px;
  background: color-mix(in srgb, var(--ion-color-warning) 38%, transparent);
  color: inherit;
}
@keyframes assistant-changed {
  to {
    opacity: 0;
    visibility: hidden;
  }
}
</style>
