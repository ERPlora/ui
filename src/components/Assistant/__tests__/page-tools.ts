import { afterEach, vi } from 'vitest';

import { type AssistantPageTool, offerPageTools, type PageOffer, withdrawPageTools } from '../pageTools';
import type { PendingCall } from '../stream';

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

/** A promise settled by hand, for a page that is still working. */
export function working() {
  let finish: (value: unknown) => void = () => {};
  const work = new Promise<unknown>((resolve) => {
    finish = resolve;
  });
  return { run: vi.fn<AssistantPageTool['run']>(() => work), finish };
}
