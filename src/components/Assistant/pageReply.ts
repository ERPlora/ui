// What a page tool answers when the panel shows more than the model hears: a receipt under the answer (a summary with
// links to what the page can open), a file to download and, on a phone, the action that closes the panel to show what it
// wrote on the page. The model hears only `answer`; the rest is kept with the bubble, as plain data, so a reload brings it
// back (a file, by its name only).
import type { Executed, Reason } from './grounding';
import type { HandedFile } from './history';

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

/** An operation of the host a tool ran by itself: the receipts and the check of the answer count it as one the host ran
 *  in its own turn. */
export interface RanOperation {
  /** Its name, `<app>.<entity>.<action>`. */
  operation: string;
  /** A read (`query`) or a write (`command`). */
  kind: 'query' | 'command';
  app: string;
  /** The app's name in the person's language. */
  app_name?: string;
  /** The platform's screen it happened on, by its key; none for an app's. */
  screen?: string;
  outcome: Executed['outcome'];
  /** Why it failed, in a sentence for its receipt, by the language it was said in. */
  reason?: Reason;
}

export interface PageReplyParts {
  /** What the model hears, as `run` answers it without a reply: a text, anything else as JSON, nothing as done. */
  answer?: unknown;
  receipt?: AssistantPageReceipt;
  /** The host's key of the words of the action («See the draft») that closes the panel on a phone. */
  seeOnPage?: string;
  /** The operation of the host the tool ran, with how it ended. */
  ran?: RanOperation;
  /** Whether a tool of the host's own did something on the open page (filled a field, opened a form), which makes it a
   *  change of the turn; a tool of a page is always one. */
  changedPage?: boolean;
  /** A whole file the tool hands the person (the CSV of an export), with its content in base64: under the answer, to
   *  download, as a file the host's server hands. */
  handed?: HandedFile;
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
  ran?: RanOperation;
  changedPage?: boolean;
  handed?: HandedFile;
}

function contentOf(answered: unknown): string {
  if (answered === undefined) return 'Done.';
  return typeof answered === 'string' ? answered : JSON.stringify(answered);
}

export function replyOf(answered: unknown): PageReplyOf {
  if (!(answered instanceof PageReply)) return { content: contentOf(answered) };
  const { answer, ...shown } = answered.parts;
  return { content: contentOf(answer), ...shown };
}
