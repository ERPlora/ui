import { type MaybeRefOrGetter, toValue, watch } from "vue";

import { loadRecaptcha, type RecaptchaEnv } from "./recaptcha";

/** Loads Google's script as soon as a form protected by reCAPTCHA shows, so Google watches the page before the submit
 *  and the token comes at once. An empty site key (reCAPTCHA off) loads nothing. */
export function useRecaptcha(siteKey: MaybeRefOrGetter<string>, env: RecaptchaEnv = {}): void {
  watch(
    () => toValue(siteKey),
    (key) => {
      if (!key) return;
      loadRecaptcha(key, env).catch((error: unknown) => {
        console.error("reCAPTCHA: the script did not load", error);
      });
    },
    { immediate: true },
  );
}
