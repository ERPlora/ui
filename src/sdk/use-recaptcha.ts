import { getCurrentScope, type MaybeRefOrGetter, onScopeDispose, toValue, watch } from "vue";

import { loadRecaptcha, type RecaptchaEnv } from "./recaptcha";

const BADGE_HIDDEN = ".grecaptcha-badge { visibility: hidden; }";

/** Protected forms on screen. Google's script stays loaded when the app moves on without reloading, and so would its
 *  badge: it shows only while one of these forms does. */
let formsOnScreen = 0;

function showBadge(doc: Document, shown: boolean): void {
  const hiding = doc.querySelector("style[data-recaptcha-badge]");
  if (shown) {
    hiding?.remove();
    return;
  }
  if (hiding) return;
  const style = doc.createElement("style");
  style.dataset.recaptchaBadge = "";
  style.textContent = BADGE_HIDDEN;
  doc.head.append(style);
}

/** Loads Google's script as soon as a form protected by reCAPTCHA shows, so Google watches the page before the submit
 *  and the token comes at once; Google's badge shows while the form does. An empty site key (reCAPTCHA off) loads
 *  nothing. */
export function useRecaptcha(siteKey: MaybeRefOrGetter<string>, env: RecaptchaEnv = {}): void {
  const doc = env.doc ?? document;
  let counted = false;
  const count = (on: boolean): void => {
    if (counted === on) return;
    counted = on;
    formsOnScreen += on ? 1 : -1;
    showBadge(doc, formsOnScreen > 0);
  };
  watch(
    () => toValue(siteKey),
    (key) => {
      count(Boolean(key));
      if (!key) return;
      loadRecaptcha(key, env).catch((error: unknown) => {
        console.error("reCAPTCHA: the script did not load", error);
      });
    },
    { immediate: true },
  );
  if (getCurrentScope()) onScopeDispose(() => count(false));
}
