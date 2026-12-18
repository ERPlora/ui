<script setup lang="ts">
import { ref, watch } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import UserAvatar from '../UserAvatar/UserAvatar.vue';

const props = withDefaults(
  defineProps<{
    title: string | number;
    icon?: string;
    image?: string;
    /** The record is a person: their avatar, with the photo of `image` or the initials of `title`. */
    person?: boolean;
    subtitle?: string | number | null;
    testid?: string;
  }>(),
  { icon: undefined, image: undefined, person: false, subtitle: undefined, testid: undefined },
);

/** The image did not load: the icon tile takes its place until the row has another one. */
const failed = ref(false);
watch(
  () => props.image,
  () => (failed.value = false),
);
</script>

<template>
  <span class="data-table__identity">
    <UserAvatar
      v-if="person"
      decorative
      size="lg"
      :name="String(title)"
      :src="image"
    />
    <img
      v-else-if="image && !failed"
      class="data-table__identity-icon data-table__identity-image"
      :src="image"
      alt=""
      loading="lazy"
      decoding="async"
      @error="failed = true"
    >
    <HubIcon
      v-else
      class="data-table__identity-icon ep-icon-tile"
      :name="icon ?? 'ion:image-outline'"
    />
    <span class="data-table__identity-text">
      <span class="data-table__identity-title">{{ title }}</span>
      <span
        v-if="subtitle !== undefined && subtitle !== null && subtitle !== ''"
        class="data-table__identity-subtitle"
        :data-testid="testid"
      >{{ subtitle }}</span>
    </span>
  </span>
</template>

<style scoped>
.data-table__identity { display: flex; align-items: center; gap: 12px; width: 100%; min-width: 0; }
.data-table__identity-icon { flex: none; width: 44px; height: 44px; color: var(--ep-primary-text); font-size: 22px; }
.data-table__identity-image { display: block; object-fit: cover; border-radius: var(--ep-radius-sm); background: var(--ep-surface-muted); }
.data-table__identity-text { display: grid; gap: 2px; min-width: 0; }
.data-table__identity-title { min-width: 0; color: var(--ion-text-color); font-weight: 650; line-height: 1.3; overflow-wrap: break-word; }
/* A word the table cannot fit beside its last column breaks at a syllable, with a hyphen, in the page's language;
   only then, since the browser also hyphenates a word that would fit on the next line. */
:global(.data-table--name-hyphens .data-table__identity-title) { hyphens: auto; }
.data-table__identity-subtitle { min-width: 0; color: var(--ep-text-muted); font-size: 12px; font-weight: 500; line-height: 1.35; overflow-wrap: break-word; }
</style>
