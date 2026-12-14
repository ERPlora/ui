// What a page tool answers when the panel shows more than the model hears: a receipt under the answer (a summary with
// links to what the page can open) and, on a phone, the action that closes the panel to show what it wrote on the page.
// The model hears only `answer`; the rest is kept with the bubble, as plain data, so a reload brings it back.

/** A link of a receipt: something the screen opens by its path. */
export interface AssistantReceiptLink {
  title: string;
  /** ISO 8601 (a day, `2025-12-18`, or an instant): said as a day in the screen's language. */
  date?: string;
  /** A path of the app (`/email_inbox/inbox/0193…`); one it does not serve is plain text. */
  path: string;
  /** Its icon, by its Iconify name. */
  icon?: string;
}

/** A line under the answer that unfolds the list of its links. */
export interface AssistantPageReceipt {
  /** Its icon, by its Iconify name (`ion:search-outline`). */
  icon: string;
  /** The host's sentence, a key of its catalogue, said with `count` (how many links) and `values`. */
  key: string;
  values?: Record<string, string | number>;
  links?: AssistantReceiptLink[];
}

export interface PageReplyParts {
  /** What the model hears, as `run` answers it without a reply: a text, anything else as JSON, nothing as done. */
  answer?: unknown;
  receipt?: AssistantPageReceipt;
  /** The host's key of the words of the action («See the draft») that closes the panel on a phone. */
  seeOnPage?: string;
}

class PageReply {
  constructor(readonly parts: PageReplyParts) {}
}

/** What a page tool's `run` returns to show more than the model hears. */
export function pageReply(parts: PageReplyParts): PageReply {
  return new PageReply(parts);
}

/** What the model hears of what a tool answered, and what the panel shows of it. */
export interface PageReplyOf {
  content: string;
  receipt?: AssistantPageReceipt;
  seeOnPage?: string;
}

function contentOf(answered: unknown): string {
  if (answered === undefined) return 'Done.';
  return typeof answered === 'string' ? answered : JSON.stringify(answered);
}

export function replyOf(answered: unknown): PageReplyOf {
  if (!(answered instanceof PageReply)) return { content: contentOf(answered) };
  const { answer, receipt, seeOnPage } = answered.parts;
  return { content: contentOf(answer), ...(receipt ? { receipt } : {}), ...(seeOnPage ? { seeOnPage } : {}) };
}
