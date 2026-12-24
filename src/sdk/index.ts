// Public entry of the SDK (`@erplora/ui/sdk`): transport, typed API client, file downloads, optimistic
// overlays, the Vue composables and reCAPTCHA Enterprise's loader for the public forms. Projects augment
// `Operations` here from their generated OpenAPI types.
export {
  ALLAUTH_BROWSER_BASE,
  createAllauthClient,
  type AllauthClient,
  type AllauthDeps,
  type PasswordChange,
  type ProviderProcess,
  type ProviderRedirectForm,
} from "./allauth";
export {
  isReauthenticationRequired,
  ReauthenticationRequiredError,
  type AllauthFlow,
  type AllauthProvider,
  type AllauthUser,
  type Authenticator,
  type AuthState,
  type ProviderAccount,
  type RecoveryCodes,
  type TotpSetup,
  type TotpStatus,
} from "./allauth-replies";
export { createApiClient, type ApiClient, type ApiClientOptions } from "./api-client";
export { backoffDelay, DEFAULT_RETRY_MS, MAX_BACKOFF_MS } from "./backoff";
export { readSpaConfig, SPA_CONFIG_ELEMENT_ID, SpaConfigError, type SpaConfig } from "./config";
export { attachmentName, fetchFile, type FetchedFile } from "./download";
export {
  ApiError,
  fieldErrors,
  isConflict,
  isUnauthorized,
  LIVE_ERROR_STATUS,
  parseErrorEnvelope,
  type ErrorDetails,
  type FieldErrors,
} from "./errors";
export {
  CLIENT_INSTANCE_HEADER,
  createHeaderProvider,
  DEVICE_ID_HEADER,
  ELEVATION_TOKEN_HEADER,
  NATIVE_APP_HEADER,
  readCookie,
  type HeaderConfig,
  type HeaderDeps,
  type HeaderProvider,
} from "./headers";
export {
  createLiveClient,
  LIVE_CLIENT_KEY,
  provideLiveClient,
  useLiveClient,
  type BrowserDeps,
  type LiveClient,
} from "./live-client";
export {
  HTTP_METHODS,
  isQueryRoute,
  parseOperationRoutes,
  type HttpMethod,
  type InputArgs,
  type InputOf,
  type OperationRoute,
  type OperationRoutes,
  type Operations,
  type OpName,
  type OutputOf,
} from "./operations";
export {
  createOptimisticStore,
  SETTLE_TIMEOUT_MS,
  type OptimisticStore,
  type OptimisticStoreOptions,
  type Overlay,
} from "./optimistic";
export { onPageReturn } from "./page-on-view";
export {
  type BrowserPrintSocket,
  createPrintChannel,
  type PrintChannel,
  type PrintChannelEvent,
  type PrintChannelOptions,
  type PrintSocket,
} from "./print-channel";
export { errorText, MAX_ERROR_LENGTH, type PrintJob } from "./print-job";
export {
  loadRecaptcha,
  RECAPTCHA_SCRIPT,
  RECAPTCHA_SCRIPT_ORIGINS,
  RECAPTCHA_TOKEN_FIELD,
  RECAPTCHA_TOKEN_TIMEOUT_MS,
  recaptchaToken,
  resetRecaptcha,
  type RecaptchaEnterprise,
  type RecaptchaEnv,
} from "./recaptcha";
export { createSseParser, type SseFrame, type SseParser } from "./sse-parser";
export { WATCHDOG_MS } from "./stream-connection";
export {
  createStreamManager,
  HIDDEN_CLOSE_MS,
  RESUBSCRIBE_DEBOUNCE_MS,
  type ActiveSubscription,
  type LiveSubscription,
  type StreamManager,
  type StreamStatus,
  type SubEvent,
  type SubListener,
  type Unsubscribe,
} from "./stream-manager";
export { type StreamManagerOptions } from "./stream-state";
export {
  encodeSubscriptions,
  MAX_QUERY_BYTES,
  MAX_SUBSCRIPTIONS,
  stableJson,
  type WireSubscription,
} from "./subscriptions";
export { useCommand, type OptimisticUpdates, type UseCommand, type UseCommandOptions } from "./use-command";
export { RELEASE_GRACE_MS, useLive, type LiveStatus, type UseLive, type UseLiveOptions } from "./use-live";
export { useRecaptcha } from "./use-recaptcha";
