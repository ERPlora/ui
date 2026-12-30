// The assistant's second mode, for a host that configures it (`AssistantConfig.browser`): the model's calls are done here,
// in the browser, with the host's own tools and the session of the person, and the host's server only passes the
// conversation on to the model. The mode is chosen on the device and fixed for each conversation. A turn is driven as
// one of the server's mode (`./turn`): what changes is what it sends, to where and which tools it offers.
import type { LiveClient } from '../../sdk/live-client';
import type { AssistantBrowser, AssistantBrowserContext } from './config';
import { type AssistantMode, type ChatMessage, emptyThread, type Thread } from './history';
import { offeredPageTools, type OfferedPageTools, pageToolSpecs } from './pageTools';
import type { Turn } from './round';
import { type BrowserTurnBody, postTurn, type TurnOptions } from './stream';

/** Where the device keeps the mode chosen. */
export const MODE_KEY = 'erplora.assistant.mode';

/** The mode a new conversation takes: the one chosen on this device, of those the host has. */
export function chosenMode(browser: AssistantBrowser | undefined, storage: Storage | undefined): AssistantMode {
  if (browser?.only) return 'browser';
  try {
    return browser && storage?.getItem(MODE_KEY) === 'browser' ? 'browser' : 'server';
  } catch {
    return 'server';
  }
}

export function keepMode(mode: AssistantMode, storage: Storage | undefined): void {
  try {
    storage?.setItem(MODE_KEY, mode);
  } catch {
    // A storage that refuses: the next conversation is of the server's mode.
  }
}

/** `thread` with its mode: `chosen` while nothing was said in it, its own from then on. A conversation of a mode the host
 *  does not have starts again empty, in `chosen`: one of the browser's without `chosen` (whose calls the server does not
 *  know), and one of the server's where the browser's is the `only` one. */
export function threadFor(thread: Thread, chosen: AssistantMode | undefined, only = false): Thread {
  if (thread.conversation.length === 0) return { ...thread, mode: chosen ?? 'server' };
  const gone = thread.mode === 'browser' ? !chosen : only;
  return gone ? emptyThread(thread.user, chosen) : thread;
}

/** What a round sends: its turn, the conversation and the tools it offers. */
export interface BrowserRound {
  turn: Turn;
  messages: ChatMessage[];
  offered: OfferedPageTools;
}

/** How the turns of the browser mode go out. */
export interface BrowserTurns {
  /** The mode a new conversation takes. */
  mode: () => AssistantMode;
  /** Whether it is the only mode (`AssistantBrowser.only`). */
  only: boolean;
  /** The client of the page, which the host's context and tools call the API with. */
  setClient: (client: LiveClient) => void;
  /** The host's tools and those of the open pages. */
  offered: () => OfferedPageTools;
  send: (round: BrowserRound, options: TurnOptions) => Promise<void>;
}

/** What replaces the parts of `browserTurns` that reach the browser. */
export interface BrowserTurnsDeps {
  storage: Storage | undefined;
  post?: (body: BrowserTurnBody, options: TurnOptions) => Promise<void>;
}

/** `work`, unless `signal` stops it first. */
function unlessStopped<T>(work: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  const stop = new Promise<never>((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError')), { once: true });
  });
  return Promise.race([work, stop]);
}

function bodyOf({ turn, messages, offered }: BrowserRound, { instructions, index }: AssistantBrowserContext): BrowserTurnBody {
  const body: BrowserTurnBody = { messages, instructions, index, page_tools: pageToolSpecs(offered) };
  if (turn.pageNow) body.page_now = turn.pageNow;
  if (turn.continuation) body.continuation = turn.continuation;
  return body;
}

export function browserTurns(browser: AssistantBrowser, deps: BrowserTurnsDeps): BrowserTurns {
  const post = deps.post ?? ((body, options) => postTurn(body, { ...options, url: browser.turnUrl }));
  let client: LiveClient | undefined;

  async function contextOf(): Promise<AssistantBrowserContext> {
    if (!client) throw new Error('assistant: setClient() was not called before a turn of the browser mode');
    return browser.context(client);
  }

  return {
    mode: () => chosenMode(browser, deps.storage),
    only: browser.only === true,
    setClient: (given) => {
      client = given;
    },
    offered: () => offeredPageTools(client && browser.tools(client)),
    async send(round, options) {
      const { turn } = round;
      turn.context ??= await unlessStopped(contextOf(), options.signal);
      await post(bodyOf(round, turn.context), options);
    },
  };
}
