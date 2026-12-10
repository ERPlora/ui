// reCAPTCHA Enterprise in the browser, score-based and invisible: no checkbox, no puzzle. Google's `enterprise.js`
// watches the page; on submit a form asks it for a token of its own action
// (`grecaptcha.enterprise.execute(siteKey, {action})`) and sends it as `recaptcha_token`; the server asks Google
// about it and refuses a bot, a token of another form or none at all.
//   - Our code inserts the script with the page's nonce (CSP `'strict-dynamic'` trusts what a nonced script inserts).
//     In the SPA a script's address is a Trusted Types sink: the shell's `default` policy admits Google's two paths
//     when the project passes `createShell({ trustedScriptOrigins: [...RECAPTCHA_SCRIPT_ORIGINS] })`.
//   - The badge Google paints is hidden, which Google allows only with its notice near the form (`RecaptchaNotice`).
//     The rule that hides it goes in with Google's script: reCAPTCHA off emits no CSS of it.
//   - A token that cannot be had (Google blocked by an extension, down, slower than the timeout) is no token: the form
//     still goes, and the server refuses it and says why.

/** Google's loader of reCAPTCHA Enterprise (`?render=<site key>`: score-based, invisible). */
export const RECAPTCHA_SCRIPT = "https://www.google.com/recaptcha/enterprise.js";
/** Where Google's scripts come from: the loader sets its release from `www.gstatic.com/recaptcha/` as a plain string,
 *  so both paths go in the shell's trusted script origins, and nothing else of Google's origins. */
export const RECAPTCHA_SCRIPT_ORIGINS: readonly string[] = [
  "https://www.google.com/recaptcha/",
  "https://www.gstatic.com/recaptcha/",
];
/** How long a form waits for its token before it goes without one. */
export const RECAPTCHA_TOKEN_TIMEOUT_MS = 10_000;
/** The form field the token travels in, as the server reads it. */
export const RECAPTCHA_TOKEN_FIELD = "recaptcha_token";

const BADGE_STYLE = ".grecaptcha-badge { visibility: hidden; }";

/** What the forms use of `grecaptcha.enterprise`. */
export interface RecaptchaEnterprise {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
}
type RecaptchaWindow = Window & { grecaptcha?: { enterprise?: RecaptchaEnterprise } };

export interface RecaptchaEnv {
  doc?: Document;
  win?: Window;
  timeoutMs?: number;
}

let loading: { siteKey: string; promise: Promise<RecaptchaEnterprise> } | null = null;

/** Hides Google's badge on `doc`, once. */
function hideBadge(doc: Document): void {
  if (doc.querySelector("style[data-recaptcha-badge]")) return;
  const style = doc.createElement("style");
  style.dataset.recaptchaBadge = "";
  style.textContent = BADGE_STYLE;
  doc.head.append(style);
}

/** `grecaptcha.enterprise` once ready, loading Google's script the first time. A failure rejects (and the next call
 *  tries again). */
export function loadRecaptcha(siteKey: string, { doc = document, win = window }: RecaptchaEnv = {}): Promise<RecaptchaEnterprise> {
  if (loading?.siteKey === siteKey) return loading.promise;
  hideBadge(doc);
  const present = (win as RecaptchaWindow).grecaptcha?.enterprise;
  const attempt = new Promise<RecaptchaEnterprise>((resolve, reject) => {
    if (present) {
      present.ready(() => resolve(present));
      return;
    }
    const script = doc.createElement("script");
    script.async = true;
    const nonce = doc.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (nonce) script.nonce = nonce;
    script.onload = () => {
      const enterprise = (win as RecaptchaWindow).grecaptcha?.enterprise;
      if (enterprise) enterprise.ready(() => resolve(enterprise));
      else reject(new Error("reCAPTCHA loaded without grecaptcha.enterprise"));
    };
    script.onerror = () => reject(new Error("reCAPTCHA could not be loaded"));
    script.src = `${RECAPTCHA_SCRIPT}?render=${encodeURIComponent(siteKey)}`;
    doc.head.append(script);
  });
  loading = { siteKey, promise: attempt };
  attempt.catch(() => {
    if (loading?.promise === attempt) loading = null;
  });
  return attempt;
}

/** Forgets a load in flight, so the next call inserts the script again (tests). */
export function resetRecaptcha(): void {
  loading = null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`reCAPTCHA did not answer in ${ms} ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

/** Google's token of `action`; `undefined` without a site key (reCAPTCHA off) or when it cannot be had in time. */
export async function recaptchaToken(siteKey: string, action: string, env: RecaptchaEnv = {}): Promise<string | undefined> {
  if (!siteKey) return undefined;
  try {
    return await withTimeout(
      loadRecaptcha(siteKey, env).then((enterprise) => enterprise.execute(siteKey, { action })),
      env.timeoutMs ?? RECAPTCHA_TOKEN_TIMEOUT_MS,
    );
  } catch (error) {
    console.error("reCAPTCHA: no token for", action, error);
    return undefined;
  }
}
