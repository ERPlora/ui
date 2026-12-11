import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";

import { loadRecaptcha } from "./recaptcha";
import { useRecaptcha } from "./use-recaptcha";

vi.mock("./recaptcha", () => ({ loadRecaptcha: vi.fn() }));

const load = vi.mocked(loadRecaptcha);

beforeEach(() => {
  load.mockReset();
  load.mockResolvedValue({ ready: vi.fn(), execute: vi.fn() });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useRecaptcha", () => {
  it("loads Google's script as the form shows, so the token comes at once on submit", () => {
    const scope = effectScope();
    scope.run(() => useRecaptcha("site-key"));

    expect(load).toHaveBeenCalledExactlyOnceWith("site-key", {});
    scope.stop();
  });

  it("loads nothing while reCAPTCHA is off, and loads once a site key arrives", async () => {
    const siteKey = ref("");
    const scope = effectScope();
    scope.run(() => useRecaptcha(siteKey));
    expect(load).not.toHaveBeenCalled();

    siteKey.value = "site-key";
    await nextTick();

    expect(load).toHaveBeenCalledExactlyOnceWith("site-key", {});
    scope.stop();
  });

  it("reads the site key from a getter and passes the page's environment on", () => {
    const env = { doc: document, win: window };
    const scope = effectScope();
    scope.run(() => useRecaptcha(() => "site-key", env));

    expect(load).toHaveBeenCalledExactlyOnceWith("site-key", env);
    scope.stop();
  });

  it("logs a script that does not load instead of breaking the page", async () => {
    const failure = new Error("reCAPTCHA could not be loaded");
    load.mockRejectedValue(failure);
    const scope = effectScope();
    scope.run(() => useRecaptcha("site-key"));
    await Promise.resolve();
    await Promise.resolve();

    expect(console.error).toHaveBeenCalledWith("reCAPTCHA: the script did not load", failure);
    scope.stop();
  });
});
