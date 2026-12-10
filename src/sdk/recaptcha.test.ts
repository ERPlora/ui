// reCAPTCHA Enterprise in the browser, score-based and invisible (no checkbox, no puzzle): Google's enterprise.js,
// inserted by our code with the page's nonce, and a token per action, which the server asks Google about. A token
// that cannot be had (Google blocked, slow) is no token: the server refuses the form and says why.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { installTrustedTypesPolicy } from "../shell/boot/trusted-types.boot";
import {
  loadRecaptcha,
  RECAPTCHA_SCRIPT,
  RECAPTCHA_SCRIPT_ORIGINS,
  RECAPTCHA_TOKEN_FIELD,
  RECAPTCHA_TOKEN_TIMEOUT_MS,
  recaptchaToken,
  resetRecaptcha,
} from "./recaptcha";

type Enterprise = { ready: (callback: () => void) => void; execute: ReturnType<typeof vi.fn> };

/** A page as the loader sees it: its nonced script, its head (the scripts and the styles put in it), and Google's
 *  `grecaptcha` once its script loads. */
function page(options: { nonce?: string; loads?: boolean; execute?: Enterprise["execute"] } = {}) {
  const appended: HTMLScriptElement[] = [];
  const styles: HTMLStyleElement[] = [];
  const nonced = document.createElement("script");
  if (options.nonce) nonced.nonce = options.nonce;
  const win: { grecaptcha?: { enterprise?: Enterprise } } = {};
  const execute = options.execute ?? vi.fn(async (_key: string, { action }: { action: string }) => `token-for-${action}`);
  const doc = {
    createElement: (tag: string) => document.createElement(tag),
    querySelector: (selector: string) => {
      if (selector === "script[nonce]") return options.nonce ? nonced : null;
      if (selector === "style[data-recaptcha-badge]") return styles[0] ?? null;
      return null;
    },
    head: {
      append: (el: HTMLScriptElement | HTMLStyleElement) => {
        if (el instanceof HTMLStyleElement) {
          styles.push(el);
          return;
        }
        appended.push(el);
        if (options.loads === false) return;
        queueMicrotask(() => {
          win.grecaptcha = { enterprise: { ready: (callback) => callback(), execute } };
          el.onload?.(new Event("load"));
        });
      },
    },
  } as unknown as Document;
  return { doc, win: win as unknown as Window, appended, styles, execute, raw: win };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  resetRecaptcha();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("loadRecaptcha", () => {
  it("inserts enterprise.js once, from Google, with the site key, async and with the page’s nonce", async () => {
    const p = page({ nonce: "n0nce" });

    const first = loadRecaptcha("site-key", { doc: p.doc, win: p.win });
    const second = loadRecaptcha("site-key", { doc: p.doc, win: p.win });

    const enterprise = await first;
    expect(enterprise).toBe(p.raw.grecaptcha?.enterprise);
    expect(second).toBe(first);
    expect(p.appended).toHaveLength(1);
    const [script] = p.appended;
    expect(script.src).toBe(`${RECAPTCHA_SCRIPT}?render=site-key`);
    expect(RECAPTCHA_SCRIPT).toBe("https://www.google.com/recaptcha/enterprise.js");
    expect(script.async).toBe(true);
    expect(script.nonce).toBe("n0nce");
  });

  it("puts the site key in the script’s address encoded", async () => {
    const p = page();

    await loadRecaptcha("key&render=other", { doc: p.doc, win: p.win });

    expect(p.appended[0].src).toBe(`${RECAPTCHA_SCRIPT}?render=key%26render%3Dother`);
  });

  it("uses a grecaptcha already on the page without inserting a second script", async () => {
    const p = page();
    const ready = vi.fn((callback: () => void) => callback());
    p.raw.grecaptcha = { enterprise: { ready, execute: vi.fn() } };

    await expect(loadRecaptcha("site-key", { doc: p.doc, win: p.win })).resolves.toBe(p.raw.grecaptcha.enterprise);
    expect(p.appended).toEqual([]);
    expect(ready).toHaveBeenCalledOnce();
  });

  it("hides Google’s badge as its script goes in, with one style and never a second one", async () => {
    // Google's terms allow the badge hidden only with its notice near the form (RecaptchaNotice). No style without
    // the script: reCAPTCHA off emits no CSS of it.
    const p = page({ loads: false });

    void loadRecaptcha("site-key", { doc: p.doc, win: p.win }).catch(() => undefined);
    resetRecaptcha();
    void loadRecaptcha("site-key", { doc: p.doc, win: p.win }).catch(() => undefined);

    expect(p.appended).toHaveLength(2);
    expect(p.styles.map((style) => [style.dataset.recaptchaBadge, style.textContent])).toEqual([
      ["", ".grecaptcha-badge { visibility: hidden; }"],
    ]);
  });

  it("rejects when the script fails, and tries again next time", async () => {
    const p = page({ loads: false });

    const first = loadRecaptcha("site-key", { doc: p.doc, win: p.win });
    p.appended[0].onerror?.(new Event("error"));

    await expect(first).rejects.toThrow("reCAPTCHA could not be loaded");
    loadRecaptcha("site-key", { doc: p.doc, win: p.win }).catch(() => undefined);
    expect(p.appended).toHaveLength(2);
  });

  it("rejects when the script loads without grecaptcha.enterprise", async () => {
    const p = page({ loads: false });

    const loading = loadRecaptcha("site-key", { doc: p.doc, win: p.win });
    p.appended[0].onload?.(new Event("load"));

    await expect(loading).rejects.toThrow("reCAPTCHA loaded without grecaptcha.enterprise");
  });
});

describe("recaptchaToken", () => {
  it("asks Google for a token of the action", async () => {
    const p = page();

    await expect(recaptchaToken("site-key", "login", { doc: p.doc, win: p.win })).resolves.toBe("token-for-login");
    expect(p.execute).toHaveBeenCalledWith("site-key", { action: "login" });
  });

  it("without a site key (reCAPTCHA off) asks nothing and gives nothing", async () => {
    const p = page();

    await expect(recaptchaToken("", "login", { doc: p.doc, win: p.win })).resolves.toBeUndefined();
    expect(p.appended).toEqual([]);
    expect(p.styles).toEqual([]);
  });

  it("gives nothing when Google fails, and says so in the console", async () => {
    const p = page({ execute: vi.fn(async () => Promise.reject(new Error("Invalid site key"))) });

    await expect(recaptchaToken("site-key", "login", { doc: p.doc, win: p.win })).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("gives nothing when Google does not answer in time", async () => {
    vi.useFakeTimers();
    const p = page({ loads: false });

    const token = recaptchaToken("site-key", "login", { doc: p.doc, win: p.win, timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);

    await expect(token).resolves.toBeUndefined();
  });

  it("waits ten seconds by default", async () => {
    vi.useFakeTimers();
    const p = page({ loads: false });
    let settled = false;

    void recaptchaToken("site-key", "login", { doc: p.doc, win: p.win }).then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(RECAPTCHA_TOKEN_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(settled).toBe(true);
    expect(RECAPTCHA_TOKEN_TIMEOUT_MS).toBe(10_000);
  });
});

describe("what the server and the shell are told", () => {
  it("names the field the token travels in as the server reads it", () => {
    expect(RECAPTCHA_TOKEN_FIELD).toBe("recaptcha_token");
  });

  it("lets the shell’s Trusted Types policy admit Google’s loader and its release, and nothing else of Google", () => {
    const createPolicy = vi.fn((_name: string, rules: { createScriptURL: (url: string) => string }) => rules);
    const win = { trustedTypes: { createPolicy, defaultPolicy: null } } as unknown as Window;

    expect(installTrustedTypesPolicy(win, false, RECAPTCHA_SCRIPT_ORIGINS)).toBe(true);
    const { createScriptURL } = createPolicy.mock.calls[0][1];

    for (const url of [
      `${RECAPTCHA_SCRIPT}?render=site-key`,
      "https://www.gstatic.com/recaptcha/releases/NhfdZHzre16wrc2m6BxEdu7J/recaptcha__es.js",
    ]) {
      expect(createScriptURL(url), url).toBe(url);
    }
    for (const url of ["https://www.google.com/maps/api/js", "https://www.gstatic.com/firebasejs/x.js"]) {
      expect(() => createScriptURL(url), url).toThrow(TypeError);
    }
  });
});
