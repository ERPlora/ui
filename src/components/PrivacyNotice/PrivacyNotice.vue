<script setup lang="ts">
// The page writes the sentence in its own words; the piece ends it with the underlined link to the policy.
//   <PrivacyNotice :text="t('chat.start.privacy', { business })" :link-label="t('chat.start.privacyLink')" :href="url" />
import { openExternalLink } from '../../shell/open-external';

defineProps<{
  /** The page's sentence before the link, such as «Your details will be used by … Read the». */
  text: string;
  /** The words of the link, such as «privacy policy». */
  linkLabel: string;
  /** The address of the privacy policy. */
  href: string;
  testid?: string;
}>();
</script>

<template>
  <p
    class="privacy-notice"
    :data-testid="testid"
  >
    {{ text }}
    <a
      class="privacy-notice__link"
      :href="href"
      target="_blank"
      rel="noopener noreferrer"
      @click="openExternalLink(href, $event)"
    >{{ linkLabel }}</a>.
  </p>
</template>

<style scoped>
.privacy-notice {
  margin: 0;
  color: var(--ep-text-muted);
  font-size: 0.85rem;
  line-height: 1.5;
}
.privacy-notice__link {
  color: var(--ep-primary-text);
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
