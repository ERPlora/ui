// Public types of the shared inbox pieces.

/** A person of the team, as an inbox names them. */
export interface InboxPerson {
  id: string;
  name: string;
}

/** Where a conversation stands: waiting for the business, for the other side, or done. */
export type InboxStatus = 'open' | 'pending' | 'closed';

/** One way of writing in a conversation's composer: reply, reply all, forward, an internal note… */
export interface InboxComposerMode {
  /** What the page calls it (`v-model:mode`). */
  value: string;
  label: string;
  /** `set:name`, registered in the shell. */
  icon: string;
  /** Writes an internal note: the composer shows its `note` slot in place of the reply. */
  note?: boolean;
}

/** Where the draft being written stands: on its way to the server, kept there, or its last save failed. */
export type InboxDraftState = 'saving' | 'saved' | 'failed';
