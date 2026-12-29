// The assistant's chat, the same for the Hub and the SaaS (each with its own tools): the panel, its topbar button, the
// conversation's state and the card's words. The host configures it once when it boots
// (`configureAssistant`) and merges its words (`assistantMessages`) into its catalogues.
export { default as AssistantButton } from './AssistantButton.vue';
export { default as AssistantEmpty } from './AssistantEmpty.vue';
export { default as AssistantMarkdown } from './AssistantMarkdown.vue';
export { default as AssistantPanel } from './AssistantPanel.vue';
export { cardLine, fieldLabelKey, fieldLines, fieldText, typedMatches } from './card';
export type { AssistantCard, AssistantField, CardFormat } from './card';
export { assistantConfig, configureAssistant, spentNoteKeyOf, verbKeyOf } from './config';
export type {
  AssistantApproval,
  AssistantBrowser,
  AssistantBrowserContext,
  AssistantConfig,
  AssistantReportInput,
  AssistantToolFile,
  AssistantUsage,
} from './config';
export type { AssistantMode, Bubble, ChatMessage } from './history';
export { assistantMessages } from './messages';
export { pageReply } from './pageReply';
export type { AssistantPageReceipt, AssistantReceiptLink, PageReplyParts, RanOperation } from './pageReply';
export type { AssistantPageTool, PageCall } from './pageTools';
export { createAssistant, forgetAssistant, installAssistant, useAssistant } from './state';
export type { Assistant, AssistantDeps, AssistantState } from './state';
export type { BrowserTurnBody, Decision, PendingCall, TurnBody, TurnFrame, TurnOptions } from './stream';
export { useAssistantMode } from './useAssistantMode';
export type { AssistantModeChoice } from './useAssistantMode';
export { useAssistantPageContext } from './useAssistantPageContext';
export type { AssistantPageContext } from './useAssistantPageContext';
export { useAssistantPageTools } from './useAssistantPageTools';
export { usePageAssistant } from './usePageAssistant';
export { default as AssistantWriting } from './AssistantWriting.vue';
