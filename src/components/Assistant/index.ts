// The assistant's chat, the same for the Hub and the SaaS (each with its own tools): the panel, its topbar button, the
// conversation's state, dictation and the card's words. The host configures it once when it boots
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
  AssistantConfig,
  AssistantReportInput,
  AssistantToolFile,
  AssistantUsage,
} from './config';
export { default as DictateButton } from './DictateButton.vue';
export { useDictation } from './dictation';
export type { Dictation, DictationOptions, DictationProblem } from './dictation';
export type { Bubble, ChatMessage } from './history';
export { ASSISTANT_ICONS } from './icons';
export { browserVoice } from './input';
export type { VoiceEnv } from './input';
export { assistantMessages } from './messages';
export { pageReply } from './pageReply';
export type { AssistantPageReceipt, AssistantReceiptLink, PageReplyParts } from './pageReply';
export type { AssistantPageTool, PageCall } from './pageTools';
export { createAssistant, forgetAssistant, installAssistant, useAssistant } from './state';
export type { Assistant, AssistantDeps, AssistantState } from './state';
export type { Decision, PendingCall, TurnBody, TurnFrame, TurnOptions } from './stream';
export { useAssistantPageContext } from './useAssistantPageContext';
export type { AssistantPageContext } from './useAssistantPageContext';
export { useAssistantPageTools } from './useAssistantPageTools';
export { usePageAssistant } from './usePageAssistant';
export { languageOf } from './voices';
export type { AssistantLanguage } from './voices';
export { default as AssistantWriting } from './AssistantWriting.vue';
