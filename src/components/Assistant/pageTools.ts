// The tools the open pages offer the assistant: a page takes part in the chat as the client tools of any chat do. A
// round of a turn carries what they are, and a call comes back to the page that offered it, which does it there; the
// model hears what it answers. A page closed meanwhile does nothing, and no other page takes its calls.
import { ApiError, type FieldErrors } from '../../sdk/errors';
import type { AssistantCard } from './card';
import type { Executed } from './grounding';
import type { Attachment } from './history';
import { type PageReplyOf, replyOf } from './pageReply';
import type { Decision, PendingCall } from './stream';

export interface AssistantPageTool {
  /** Lower-case words joined by one `_` (`invoice_sheet_propose`): the host's own tools have two. */
  name: string;
  /** What it does and when to use it, for the model: in English, as the host's. */
  description: string;
  /** The JSON Schema of its arguments, an object. */
  parameters: Record<string, unknown>;
  /** Does it on the page. What it answers is what the model hears: a text, or anything else as JSON; an error it
   *  throws, why it could not, an `ApiError` with its fields. `signal` is aborted by «Stop». */
  run: (args: Record<string, unknown>, signal: AbortSignal, call: PageCall) => unknown;
  /** What of the page changes there without the model, as data (JSON): read when the person sends a message, which the
   *  host tells the model beside it. */
  now?: () => unknown;
}

/** What the open pages said of themselves when the person sent a message, by the name of the tool that says it. */
export type PageNow = Record<string, unknown>;

/** The call a page answers: its id and the continuation of the round that asked for it, for a page whose work needs the
 *  model again on its server, which hands both to the host's gateway so that work is part of the same request. */
export interface PageCall {
  call_id: string;
  continuation: string | null;
  /** Shows the person `card` as the one of any write and waits for the answer: a «Cancel» also when the turn is stopped
   *  or the card is one the chat never does (`blocked`). */
  confirm: (card: AssistantCard) => Promise<Decision>;
  /** The reads that went through in this conversation, of those the tools told (`pageReply`'s `ran`). */
  read: readonly string[];
  /** Whether the person attached a file in this conversation. */
  attached: boolean;
  /** The files attached in this conversation that the tab still holds whole (`attachedFiles`). */
  files: readonly Attachment[];
}

/** What a page's call takes from its round: its «Stop», and all of `PageCall` but its id. */
export interface PageRound extends Omit<PageCall, 'call_id'> {
  signal: AbortSignal;
}

/** A tool as a turn carries it. */
export type PageToolSpec = Pick<AssistantPageTool, 'name' | 'description' | 'parameters'>;

/** What an open page offers, read when it is needed: it may change with the page. */
export interface PageOffer {
  tools: () => readonly AssistantPageTool[];
  /** They are the host's own, there whatever page is open. */
  host?: true;
}

/** Each tool offered, by its name, with the page that offers it. */
export type OfferedPageTools = ReadonlyMap<string, { page: PageOffer; tool: AssistantPageTool }>;

/** How a page answered a call: `content` is what the model hears; a reply's receipt and action, what the panel shows. */
export interface PageAnswer extends PageReplyOf {
  outcome: Executed['outcome'];
}

/** The pages open in this tab, the last one opened on top. */
const openPages = new Set<PageOffer>();

export function offerPageTools(page: PageOffer): void {
  openPages.add(page);
}

export function withdrawPageTools(page: PageOffer): void {
  openPages.delete(page);
}

/** What the open pages offer now, after the host's `own` tools; of two with one name, the page opened last offers it, and
 *  the host before any page. */
export function offeredPageTools(own: readonly AssistantPageTool[] = []): OfferedPageTools {
  const host: PageOffer = { tools: () => own, host: true };
  // First for their place, which keeps the start of the list the same on every page; last to win over a page's name.
  const offers = own.length ? [host, ...openPages, host] : [...openPages];
  return new Map(offers.flatMap((page) => page.tools().map((tool) => [tool.name, { page, tool }] as const)));
}

export function pageToolSpecs(offered: OfferedPageTools): PageToolSpec[] {
  return [...offered.values()].map(({ tool: { name, description, parameters } }) => ({ name, description, parameters }));
}

/** What the open pages say of themselves now, copied: what changes on them afterwards is not in it; none, undefined. */
export function pageNow(): PageNow | undefined {
  const said = [...offeredPageTools().values()].flatMap(({ tool }) => (tool.now ? [[tool.name, tool.now()] as const] : []));
  return said.length ? (JSON.parse(JSON.stringify(Object.fromEntries(said))) as PageNow) : undefined;
}

function notDone(outcome: PageAnswer['outcome'], error: { code: string; message: string; fields?: FieldErrors }): PageAnswer {
  return { outcome, content: JSON.stringify({ error }) };
}

/** A call of a tool that was not offered, which nobody else would answer. */
export function notOffered(): PageAnswer {
  return notDone('refused', { code: 'assistant.unknown_tool', message: 'There is no tool with this name: nothing was done.' });
}

function closed(): PageAnswer {
  return notDone('refused', { code: 'assistant.page_closed', message: 'The page that offered this tool is closed: nothing was done.' });
}

/** A call left undone because the person stopped it, or cancelled all of them. */
export function stopped(): PageAnswer {
  return notDone('cancelled', { code: 'assistant.stopped', message: 'The person stopped it.' });
}

function failed(error: unknown): PageAnswer {
  if (error instanceof ApiError) return notDone('error', { code: error.code, message: error.message, fields: error.fields });
  const message = error instanceof Error ? error.message : String(error);
  return notDone('error', { code: 'assistant.page_tool_failed', message });
}

/** The arguments the model wrote; null when they are no JSON object. */
function argumentsOf(call: PendingCall): Record<string, unknown> | null {
  try {
    const args: unknown = JSON.parse(call.arguments || '{}');
    return typeof args === 'object' && !Array.isArray(args) ? (args as Record<string, unknown> | null) : null;
  } catch {
    return null;
  }
}

/** What `tool` answers to `call`; «Stop» does not wait for it. */
async function answerOf(tool: AssistantPageTool, args: Record<string, unknown>, { signal, call }: { signal: AbortSignal; call: PageCall }): Promise<PageAnswer> {
  const stop = new Promise<PageAnswer>((resolve) => {
    signal.addEventListener('abort', () => resolve(stopped()), { once: true });
  });
  const work = async (): Promise<PageAnswer> => {
    try {
      return { outcome: 'ok', ...replyOf(await tool.run(args, signal, call)) };
    } catch (error) {
      return failed(error);
    }
  };
  return Promise.race([work(), stop]);
}

/** Does `call` of `round` on `page`, the one that offered its tool, if it is still open and still offers it. */
export async function runPageCall(page: PageOffer, call: PendingCall, round: PageRound): Promise<PageAnswer> {
  const { signal, ...rest } = round;
  if (signal.aborted) return stopped();
  const tool = page.host || openPages.has(page) ? page.tools().find(({ name }) => name === call.name) : undefined;
  if (!tool) return closed();
  const args = argumentsOf(call);
  if (!args) return notDone('error', { code: 'invalid_payload', message: 'The arguments are not a JSON object.' });
  return answerOf(tool, args, { signal, call: { call_id: call.call_id, ...rest } });
}
