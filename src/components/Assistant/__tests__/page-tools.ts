import { afterEach, vi } from 'vitest';

import { type AssistantPageTool, offerPageTools, type PageOffer, withdrawPageTools } from '../pageTools';
import type { PendingCall, TurnFrame } from '../stream';
import { asked, assistantWith, done, hub } from './assistant-state';

/** A round in which the model answers `text`. */
export const says = (text: string): TurnFrame[] => [{ type: 'text', text }, done({ append: [{ role: 'assistant', content: text }] })];
/** A round in which the model asks for `calls`. */
export const asks = (...calls: PendingCall[]): TurnFrame[] => [done({ append: [asked(...calls)], pending: calls, continuation: 'tok' })];
/** What the model heard of a call. */
export const heard = (conversation: { role: string; tool_call_id?: string; content: unknown }[], callId = 'p1') =>
  conversation.filter((message) => message.role === 'tool' && message.tool_call_id === callId).map((message) => message.content);

/** The call of a page's tool, as the model asks for it. */
export const PROPOSE: PendingCall = { call_id: 'p1', name: 'sheet_propose', arguments: '{"hours":4}' };

export function proposeTool(run: AssistantPageTool['run'] = () => 'Proposed.'): AssistantPageTool {
  return {
    name: 'sheet_propose',
    description: 'Proposes a row on the open sheet.',
    parameters: { type: 'object', properties: { hours: { type: 'number' } } },
    run,
  };
}

const opened: PageOffer[] = [];
afterEach(() => {
  for (const page of opened.splice(0)) withdrawPageTools(page);
});

/** A page that offers `tools` while it is open. */
export function openPage(...tools: AssistantPageTool[]) {
  const page: PageOffer = { tools: () => tools };
  opened.push(page);
  offerPageTools(page);
  return {
    open: () => offerPageTools(page),
    close: () => withdrawPageTools(page),
    /** Offers `others` from now on, still open. */
    change: (...others: AssistantPageTool[]) => void tools.splice(0, tools.length, ...others),
  };
}

/** A turn asked with `tool` on an open page, answered by `script`; `answer` is its bubble. */
export async function turnWith(tool: AssistantPageTool, ...script: TurnFrame[][]) {
  openPage(tool);
  const { post, bodies } = hub(...script);
  const assistant = assistantWith(post);
  await assistant.ask('añade 4 h');
  return { assistant, bodies, answer: assistant.state.thread.bubbles.at(-1)! };
}

/** A promise settled by hand, for a page that is still working. */
export function working() {
  let finish: (value: unknown) => void = () => {};
  const work = new Promise<unknown>((resolve) => {
    finish = resolve;
  });
  return { run: vi.fn<AssistantPageTool['run']>(() => work), finish };
}
