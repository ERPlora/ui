// One turn of the assistant is a single POST to the host's turn route (`AssistantConfig.turnUrl`) whose answer is a
// stream of `data: <json>` frames, read with `fetch` + `ReadableStream` as they arrive and closed when the turn ends: no
// EventSource and no second permanent stream beside the tab's `/api/live`. The SDK's client waits for a JSON body and
// cannot read a stream, hence a `fetch` of its own, same origin and with the SDK's headers (CSRF, device). A refusal of
// the server rejects with the envelope's `ApiError`, a missing network as `fetch` does, an answer that breaks off once
// started as `assistant.cut`; aborting (`signal`) stops reading.
import { readSpaConfig } from '../../sdk/config';
import { ApiError, parseErrorEnvelope } from '../../sdk/errors';
import { createHeaderProvider } from '../../sdk/headers';
import type { AssistantCard } from './card';
import type { Reason } from './grounding';
import type { ChatMessage, HandedFile } from './history';
import type { PageNow, PageToolSpec } from './pageTools';

export interface PendingCall {
  call_id: string;
  name: string;
  arguments: string;
}

export interface Decision {
  call_id: string;
  accepted: boolean;
  typed?: string;
  stop?: boolean;
}

export interface TurnBody {
  messages: ChatMessage[];
  continuation?: string | null;
  pending?: PendingCall[];
  decision?: Decision;
  setup?: boolean;
  /** What the open page offers, as it stands when the round goes out; none, left out. */
  page_tools?: PageToolSpec[];
  /** What the open page said of itself when the person sent the message; none, left out. */
  page_now?: PageNow;
}

/** A round of a turn in the browser mode: every call is done in the browser, so the server is owed none. */
export interface BrowserTurnBody extends Pick<TurnBody, 'messages' | 'continuation' | 'page_now'> {
  instructions: string;
  index: string;
  page_tools: PageToolSpec[];
}

export type TurnFrame =
  | { type: 'executed'; call_id: string; name: string; app: string; app_name?: string; screen?: string; kind: 'query' | 'command' | ''; outcome: 'ok' | 'error' | 'refused' | 'cancelled'; code: string; reason?: Reason; file?: HandedFile | null }
  | { type: 'confirm'; card: AssistantCard; call: PendingCall }
  | { type: 'text'; text: string }
  | { type: 'usage'; used: number; limit: number; resets_at: string | null; demo: boolean }
  | ({ type: 'error'; code: string; retriable?: boolean } & Record<string, unknown>)
  // `web`: whether the round brought pages of the web; `sources`: the web addresses the host's own tools consulted in it;
  // `note`: what the round wrote beside its tools is a working note, not the answer (the host says which rounds).
  // A host that does not say leaves them out.
  | { type: 'done'; append: ChatMessage[]; pending: PendingCall[]; continuation: string | null; web?: boolean; sources?: string[]; note?: boolean };

/** Whether an answer may quote pages of the web, with one round more of its turn: any round that brought pages makes it
 *  so, and a later one that brought none never undoes it (the continuation after the tools starts from scratch); a round
 *  that does not say (`undefined`) leaves it unknown unless one already brought pages. */
export function fromTheWeb(sofar: boolean | undefined, round: boolean | undefined): boolean | undefined {
  if (sofar === true || round === true) return true;
  if (sofar === undefined || round === undefined) return undefined;
  return false;
}

export interface TurnOptions {
  onFrame: (frame: TurnFrame) => void;
  signal?: AbortSignal;
}

/** Where a turn goes and with what: the host's configuration, plus the `fetcher` and `doc` a test swaps. */
export interface PostOptions extends TurnOptions {
  url: string;
  /** The pass of a request being repeated after an approval (`X-Elevation-Token`); none, no header. */
  elevationToken?: () => string | undefined;
  fetcher?: typeof fetch;
  doc?: Document;
}

function headers(doc: Document, elevationToken: PostOptions['elevationToken']): Record<string, string> {
  const config = readSpaConfig(doc);
  const provider = createHeaderProvider(config, {
    storage: {
      getItem: (key) => {
        try {
          return globalThis.localStorage?.getItem(key) ?? null;
        } catch {
          return null;
        }
      },
      setItem: (key, value) => {
        try {
          globalThis.localStorage?.setItem(key, value);
        } catch {
          // A storage that refuses: the device id lives in memory (the SDK's own fallback).
        }
      },
    },
    cookies: () => doc.cookie,
    randomUUID: () => globalThis.crypto.randomUUID(),
    getElevationToken: elevationToken,
  });
  return { ...provider.apiHeaders('POST'), Accept: 'text/event-stream', 'Content-Type': 'application/json' };
}

function emit(chunk: string, onFrame: (frame: TurnFrame) => void): void {
  for (const line of chunk.split('\n')) {
    if (!line.startsWith('data:')) continue;
    try {
      onFrame(JSON.parse(line.slice(5).trim()) as TurnFrame);
    } catch {
      // A frame that cannot be read is skipped; the turn's `done` still closes it.
    }
  }
}

/** The question reached the host once its answer starts: a stream that breaks off after that (the page reloading, a
 *  network that drops half-way) is a cut answer, while «Stop» stays the abort it is. */
async function readChunk(reader: ReadableStreamDefaultReader<Uint8Array>, status: number) {
  try {
    return await reader.read();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(status, 'assistant.cut', 'The answer broke off.');
  }
}

export async function postTurn(body: TurnBody | BrowserTurnBody, options: PostOptions): Promise<void> {
  const doc = options.doc ?? document;
  // The SDK's client cannot read a streamed answer, so the turn calls `fetch` itself, as described above.
  // eslint-disable-next-line no-restricted-globals -- see above
  const fetcher = options.fetcher ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const response = await fetcher(options.url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: headers(doc, options.elevationToken),
    body: JSON.stringify(body),
    signal: options.signal,
  });
  if (!response.ok) {
    const text = await response.text();
    let envelope: unknown = text;
    try {
      envelope = JSON.parse(text);
    } catch {
      // Not JSON (a proxy's page): the status alone says it.
    }
    throw parseErrorEnvelope(response.status, envelope);
  }
  if (!response.body) throw new ApiError(response.status, 'assistant.cut', 'The answer has no body.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await readChunk(reader, response.status);
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let end = buffer.indexOf('\n\n');
    while (end !== -1) {
      emit(buffer.slice(0, end), options.onFrame);
      buffer = buffer.slice(end + 2);
      end = buffer.indexOf('\n\n');
    }
  }
  if (buffer.trim()) emit(buffer, options.onFrame);
}
