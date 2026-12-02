// The pages of a conversation the server hands over, as the one list the chat paints: from the oldest message shown to
// the newest, with no gap and no repeat. The panel and the Hub ask for them in their own way and join them here.

interface WithId {
  id: string;
}

/** A page as the server answers it: from the oldest to the newest, and whether there are older ones. */
export interface SupportChatPage<M extends WithId> {
  messages: readonly M[];
  has_more: boolean;
}

export interface SupportChatThread<M extends WithId> {
  messages: readonly M[];
  hasMore: boolean;
}

/** `thread` with the newest page of the conversation, which takes the place of what it repeats. One that repeats nothing
 *  starts over, since whatever was written in between is missing. */
export function withNewest<M extends WithId>(thread: SupportChatThread<M>, newest: SupportChatPage<M>): SupportChatThread<M> {
  const repeatedFrom = thread.messages.findIndex(({ id }) => id === newest.messages[0]?.id);
  if (repeatedFrom <= 0) return { messages: newest.messages, hasMore: newest.has_more };
  return { messages: [...thread.messages.slice(0, repeatedFrom), ...newest.messages], hasMore: thread.hasMore };
}

/** `thread` with the page before the message `first`, unless it starts at another one by now. */
export function withEarlier<M extends WithId>(
  thread: SupportChatThread<M>,
  earlier: SupportChatPage<M>,
  first: string,
): SupportChatThread<M> {
  if (thread.messages[0]?.id !== first) return thread;
  return { messages: [...earlier.messages, ...thread.messages], hasMore: earlier.has_more };
}

/** `thread` with a message just sent, which the newest page may have brought before the answer. */
export function withSent<M extends WithId>(thread: SupportChatThread<M>, sent: M): SupportChatThread<M> {
  if (thread.messages.some(({ id }) => id === sent.id)) return thread;
  return { ...thread, messages: [...thread.messages, sent] };
}
