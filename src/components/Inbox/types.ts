// Public types of the shared inbox pieces.

/** A person of the team, as an inbox names them. */
export interface InboxPerson {
  id: string;
  name: string;
}

/** Where a conversation stands: waiting for the business, for the other side, or done. */
export type InboxStatus = 'open' | 'pending' | 'closed';
