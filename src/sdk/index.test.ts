import { describe, expect, expectTypeOf, it, vi } from "vitest";
import * as sdk from "./index";
import type { OpName } from "./operations";

vi.mock("@ionic/vue", () => ({ onIonViewDidLeave: () => {}, onIonViewWillEnter: () => {} }));

describe("sdk entry point", () => {
  it("exposes the transport building blocks", () => {
    for (const name of [
      "createSseParser",
      "readSpaConfig",
      "SpaConfigError",
      "createHeaderProvider",
      "readCookie",
      "ApiError",
      "parseErrorEnvelope",
      "fieldErrors",
      "isConflict",
      "isUnauthorized",
      "createStreamManager",
      "backoffDelay",
      "stableJson",
      "encodeSubscriptions",
      "fetchFile",
      "attachmentName",
      "createPrintChannel",
    ]) {
      expect(typeof (sdk as Record<string, unknown>)[name], name).toBe("function");
    }
  });

  it("exposes the Vue SDK: client, live queries, commands and overlays", () => {
    for (const name of [
      "createApiClient",
      "createOptimisticStore",
      "createLiveClient",
      "provideLiveClient",
      "useLiveClient",
      "useLive",
      "useCommand",
      "onPageReturn",
      "isQueryRoute",
      "parseOperationRoutes",
    ]) {
      expect(typeof (sdk as Record<string, unknown>)[name], name).toBe("function");
    }
    expect(typeof sdk.LIVE_CLIENT_KEY).toBe("symbol");
    expect(sdk.SETTLE_TIMEOUT_MS).toBe(3000);
    expect(sdk.RELEASE_GRACE_MS).toBe(2000);
    expectTypeOf<sdk.OpName>().toEqualTypeOf<OpName>();
    expectTypeOf<sdk.ErrorDetails>().toEqualTypeOf<Record<string, unknown>>();
    expectTypeOf<sdk.ApiError["details"]>().toEqualTypeOf<sdk.ErrorDetails>();
  });

  it("exposes the client of allauth.headless for the SaaS's account pages", () => {
    expect(typeof sdk.createAllauthClient).toBe("function");
    expect(sdk.ALLAUTH_BROWSER_BASE).toBe("/_allauth/browser/v1");
    expectTypeOf<sdk.ProviderAccount["provider"]>().toEqualTypeOf<sdk.AllauthProvider>();
    expectTypeOf<sdk.ProviderRedirectForm["fields"]["process"]>().toEqualTypeOf<sdk.ProviderProcess>();
    expectTypeOf<sdk.ProviderProcess>().toEqualTypeOf<"login" | "connect">();
    expectTypeOf<sdk.PasswordChange>().toEqualTypeOf<{ current_password?: string; new_password: string }>();
  });

  it("exposes reCAPTCHA Enterprise's loader for the public forms of the Hub and the SaaS", () => {
    for (const name of ["loadRecaptcha", "recaptchaToken", "resetRecaptcha", "useRecaptcha"]) {
      expect(typeof (sdk as Record<string, unknown>)[name], name).toBe("function");
    }
    expect(sdk.RECAPTCHA_SCRIPT).toBe("https://www.google.com/recaptcha/enterprise.js");
    expect(sdk.RECAPTCHA_SCRIPT_ORIGINS).toEqual(["https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/"]);
    expect(sdk.RECAPTCHA_TOKEN_FIELD).toBe("recaptcha_token");
    expect(sdk.RECAPTCHA_TOKEN_TIMEOUT_MS).toBe(10_000);
    expectTypeOf<sdk.RecaptchaEnv>().toEqualTypeOf<{ doc?: Document; win?: Window; timeoutMs?: number }>();
    expectTypeOf<sdk.RecaptchaEnterprise["execute"]>().toEqualTypeOf<(siteKey: string, options: { action: string }) => Promise<string>>();
  });

  it("exposes the contract limits", () => {
    expect(sdk.MAX_SUBSCRIPTIONS).toBe(50);
    expect(sdk.MAX_QUERY_BYTES).toBe(12 * 1024);
    expect(sdk.WATCHDOG_MS).toBe(45000);
    expect(sdk.HIDDEN_CLOSE_MS).toBe(60000);
    expect(sdk.RESUBSCRIBE_DEBOUNCE_MS).toBe(150);
  });
});
