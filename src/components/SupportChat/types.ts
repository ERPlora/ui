// Public types of SupportChat: the messages as the server answers them, so a page hands its answer over as it comes.

export interface SupportChatAttachment {
  id: string;
  name: string;
  content_type: string;
  /** In bytes. */
  size: number;
}

/** Who reads the conversation: the customer, or the team that answers them. */
export type SupportChatSide = SupportChatMessage['author'];

export interface SupportChatMessage {
  id: string;
  author: 'customer' | 'agent';
  author_name: string;
  text: string;
  /** ISO 8601. */
  created_at: string;
  attachments: readonly SupportChatAttachment[];
}

/** What the person wrote, with its files in base64 (without a `data:` prefix). */
export interface SupportChatDraft {
  text: string;
  attachments: { name: string; content_type: string; data: string }[];
}

/** What is written in the box and not sent yet. A page that keeps it, one per conversation, gives it back to the box
 *  when that conversation opens again; the box writes in it, also once it is gone, when its message is kept. */
export interface SupportChatWriting {
  text: string;
  files: File[];
  /** On its way: its answer empties it, or leaves it as it was, to send again. */
  sending: boolean;
}

/** The assistant beside the box of the team that answers: what it wrote there and the person has not touched. */
export interface SupportChatAssistant {
  /** The text is the assistant's: marked, with «Undo». */
  marked: boolean;
  /** The part it just changed, highlighted for a moment. */
  changed: { start: number; end: number } | null;
}

/** How sending what the box holds ended: `why`, the reason said over the box; '' when it left, or when nothing could. */
export interface SupportChatSubmitted {
  sent: boolean;
  why: string;
}

/** The page's sending: resolves once the message is kept, rejects with the command's error (an `ApiError`) otherwise.
 *  Resolving `false` holds it back without a word above the box: the page says why itself, under its own field. */
export type SupportChatSend = (draft: SupportChatDraft) => Promise<unknown>;
