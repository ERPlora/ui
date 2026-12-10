<script setup lang="ts">
// The badge Google paints is hidden (the style the loader puts in with Google's script), which its terms allow only
// with this notice where the person is. Showing it also loads Google's script, so it watches the page before the
// submit and the token comes at once.
import { computed, watch } from 'vue';

import { loadRecaptcha } from '../../sdk/recaptcha';
import { shellLocale } from '../../shell/i18n';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.recaptchaNotice, es: es.recaptchaNotice } as const;
const LINKS = { privacy: 'https://policies.google.com/privacy', terms: 'https://policies.google.com/terms' } as const;

const props = defineProps<{
  /** reCAPTCHA's site key; empty while reCAPTCHA is off, and then nothing is shown or loaded. */
  siteKey: string;
}>();

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);
/** The sentence in pieces, its `{privacy}` and `{terms}` as links to Google's pages. */
const parts = computed(() =>
  text.value.notice.split(/\{(privacy|terms)\}/).map((piece, index) => {
    if (index % 2 === 0) return { text: piece, href: undefined };
    const link = piece as keyof typeof LINKS;
    return { text: text.value[link], href: LINKS[link] };
  }),
);

watch(
  () => props.siteKey,
  (siteKey) => {
    if (!siteKey) return;
    loadRecaptcha(siteKey).catch((error: unknown) => {
      console.error('reCAPTCHA: the script did not load', error);
    });
  },
  { immediate: true },
);
</script>

<template>
  <p
    v-if="siteKey"
    class="recaptcha-notice"
    data-testid="recaptcha-notice"
  >
    <template
      v-for="(part, index) in parts"
      :key="index"
    >
      <a
        v-if="part.href"
        :href="part.href"
        target="_blank"
        rel="noopener"
      >{{ part.text }}</a>
      <template v-else>
        {{ part.text }}
      </template>
    </template>
  </p>
</template>

<style scoped>
.recaptcha-notice {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--ep-text-muted);
  text-align: center;
}

.recaptcha-notice a {
  color: inherit;
  text-decoration: underline;
}
</style>
