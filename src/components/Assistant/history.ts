// The conversation lives only in this tab of the person's browser (`sessionStorage`), never on a server: a reload
// brings it back, closing the tab loses it. It belongs to one person, so another one on the same till (a switch by PIN)
// starts empty and the other's is removed. An attachment's data travels once, with its question; kept, it is its name.
// A file the assistant handed (a CSV export) lives in the tab until it reloads; kept, it is its name too. A page with a
// conversation of its own (a report's notebook) keeps it under its own key, `HISTORY_KEY` and a dot before its name.
import type { GroundingNotice, Reason } from './grounding';
import type { AssistantPageReceipt } from './pageReply';

export const HISTORY_KEY = 'erplora.assistant.history';

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string }; filename?: string }
  | { type: 'input_file'; filename: string; mime_type: string; data: string };

/** A file the person attaches to a question. */
export interface Attachment {
  name: string;
  mime: string;
  /** Base64, without the `data:` prefix. */
  data: string;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

/** A message of the conversation, as the gateway reads it. */
export interface ChatMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string | ContentPart[];
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

/** A file a read of the host hands the person whole (a CSV export), as its screen's button saves it; without its
 *  `content` once kept: it is said gone, to be asked for again. */
export interface HandedFile {
  filename: string;
  content_type: string;
  content?: string;
}

/** A bubble of the panel. */
export interface Bubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  /** Names of the attached files (a user's bubble). */
  files: string[];
  notices: GroundingNotice[];
  /** False while it is being written. */
  done: boolean;
  /** Why it ended without an answer (a code of `assistant-guide.ts`'s `errorView`). */
  error?: string;
  /** Numbers of the error's sentence (the allowance's). */
  details?: Record<string, unknown>;
  stopped?: boolean;
  /** A dangerous write of the turn that names no record was not done from the chat. */
  blocked?: boolean;
  /** The question that led to an answer (for «Report a problem»). */
  question?: string;
  /** What ran in the turn, for the receipts under the bubble. */
  executed?: { name: string; app: string; app_name?: string; screen?: string; outcome: string; reason?: Reason }[];
  /** The files the turn's reads handed the person, to download under the answer. */
  handed?: HandedFile[];
  /** What the turn's page tools left under the answer (`pageReply`). */
  pageReceipts?: AssistantPageReceipt[];
  /** The host's key of the action that closes the panel on a phone to show what the turn wrote on the page. */
  seeOnPage?: string;
  /** Whether its turn brought pages of the web (any round of it), said with its report; unknown — kept before
   *  the mark, a host that does not say — when not there. */
  web?: boolean;
}

/** Who does what the model asks for: the host's server, or the browser with the host's tools (`./browserMode`). */
export type AssistantMode = 'server' | 'browser';

export interface Thread {
  user: string;
  /** Fixed while the conversation lasts. */
  mode: AssistantMode;
  conversation: ChatMessage[];
  bubbles: Bubble[];
  /** The panel was opened to set up the business: the checklist goes to the model. */
  setup: boolean;
  /** The operations its page tools read (`pageReply`'s `ran`), each once; none, left out. */
  read?: string[];
}

export function emptyThread(user: string, mode: AssistantMode = 'server'): Thread {
  return { user, mode, conversation: [], bubbles: [], setup: false };
}

function kept(part: ContentPart): ContentPart {
  if (part.type === 'input_file') return { type: 'text', text: `[Attached: ${part.filename}]` };
  if (part.type === 'image_url') return { type: 'text', text: `[Attached: ${part.filename ?? 'image'}]` };
  return part;
}

/** The files of `conversation` that still have their content, in the order they were attached: those kept by name
 *  before a reload are not among them. */
export function attachedFiles(conversation: ChatMessage[]): Attachment[] {
  return conversation.flatMap(({ content }) => (Array.isArray(content) ? content : [])).flatMap((part): Attachment[] => {
    if (part.type === 'input_file') return [{ name: part.filename, mime: part.mime_type, data: part.data }];
    if (part.type !== 'image_url') return [];
    const [, mime, data] = /^data:([^;]+);base64,(.*)$/.exec(part.image_url.url) ?? [];
    return mime ? [{ name: part.filename ?? 'image', mime, data }] : [];
  });
}

/** The thread as it is kept: attachments by name. */
export function withoutData(conversation: ChatMessage[]): ChatMessage[] {
  return conversation.map((message) =>
    Array.isArray(message.content) ? { ...message, content: message.content.map(kept) } : message,
  );
}

function said(content: ChatMessage['content']): boolean {
  return typeof content === 'string' ? content !== '' : content.length > 0;
}

/** The conversation without the tool calls that never got their result (a turn cut half way, a card lost to a
 *  reload), which a provider refuses: a message of the model left with nothing goes too. What was said and what ran stay,
 *  so the model does not do it again. */
export function withoutUnansweredCalls(conversation: ChatMessage[]): ChatMessage[] {
  const answered = new Set(conversation.filter((message) => message.role === 'tool').map((message) => message.tool_call_id));
  return conversation.flatMap((message) => {
    const asked = message.tool_calls ?? [];
    const calls = asked.filter((call) => answered.has(call.id));
    if (calls.length === asked.length) return [message];
    if (calls.length) return [{ ...message, tool_calls: calls }];
    return said(message.content) ? [{ role: message.role, content: message.content }] : [];
  });
}

function keptBubble(bubble: Bubble): Bubble {
  if (!bubble.handed) return bubble;
  return { ...bubble, handed: bubble.handed.map(({ filename, content_type }) => ({ filename, content_type })) };
}

export function loadThread(storage: Storage | undefined, user: string, key = HISTORY_KEY): Thread {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(key) ?? null;
  } catch {
    return emptyThread(user);
  }
  if (!raw) return emptyThread(user);
  let parsed: Thread;
  try {
    parsed = JSON.parse(raw) as Thread;
  } catch {
    return emptyThread(user);
  }
  if (!parsed || parsed.user !== user || !Array.isArray(parsed.conversation) || !Array.isArray(parsed.bubbles)) {
    clearThread(storage, key);
    return emptyThread(user);
  }
  return {
    ...parsed,
    mode: parsed.mode === 'browser' ? 'browser' : 'server',
    setup: Boolean(parsed.setup),
    bubbles: parsed.bubbles.map((bubble) => (bubble.done ? bubble : { ...bubble, done: true, error: bubble.error ?? 'assistant.cut' })),
  };
}

export function saveThread(storage: Storage | undefined, thread: Thread, key = HISTORY_KEY): void {
  try {
    storage?.setItem(key, JSON.stringify({ ...thread, conversation: withoutData(thread.conversation), bubbles: thread.bubbles.map(keptBubble) }));
  } catch {
    // A storage that refuses (private mode, full): the thread lives on in memory until the tab closes.
  }
}

export function clearThread(storage: Storage | undefined, key = HISTORY_KEY): void {
  try {
    storage?.removeItem(key);
  } catch {
    // Nothing kept to remove.
  }
}

/** Every thread the tab keeps: the chat's and each page's. */
export function clearThreads(storage: Storage | undefined): void {
  try {
    const keys = Array.from({ length: storage?.length ?? 0 }, (_, index) => storage?.key(index) ?? '');
    for (const key of keys) if (key === HISTORY_KEY || key.startsWith(`${HISTORY_KEY}.`)) storage?.removeItem(key);
  } catch {
    // Nothing kept to remove.
  }
}
