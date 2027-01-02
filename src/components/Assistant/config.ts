// The host's configuration of the assistant's chat (each host gives the same chat its own tools), set once when the app
// boots, before anything mounts:
//   configureAssistant({ turnUrl: '/api/assistant/turn', usage: (client) => client.api.call('<app>.assistant.usage', {}) })
// Every optional field is a piece of the chat: without it, that piece is not there.
import type { LiveClient } from '../../sdk/live-client';
import type { ShellSession } from '../../shell/session';
import type { AssistantPageTool } from './pageTools';

/** The month's messages of the assistant: `limit` 0 is a plan without it; a demo counts none. */
export interface AssistantUsage {
  used: number;
  limit: number;
  resets_at: string | null;
  demo: boolean;
}

export interface AssistantReportInput {
  message_id: string;
  reason: 'incorrect' | 'harmful' | 'instructions' | 'other';
  comment?: string;
  question?: string;
  answer: string;
  /** Whether its turn brought pages of the web (`Bubble.web`); left out when the chat does not know, and then a host
   *  whose web search is on does not mail the answer. */
  web?: boolean;
}

/** A request of a turn that someone must approve before it runs (the Hub's manager approval). */
export interface AssistantApproval {
  /** Runs the request; when it needs an approval, asks for it and runs it again. */
  run<T>(request: () => Promise<T>): Promise<T>;
  /** Whether a failure is an approval nobody gave: the write is not done and the model hears a «Cancel». */
  declined(error: unknown): boolean;
}

/** A file the host's own tools take as it is, beside what erplora.com reads (the Hub: a copy of a business, a
 *  `.blueprint.zip`). The model hears only its name; the host's tool reads the file. */
export interface AssistantToolFile {
  /** Its ending, as the file picker offers it (`.zip`). */
  extension: string;
  /** Its type, also when the browser gives another or none. */
  mime: string;
  /** Its size at most, in bytes. */
  maxBytes: number;
  /** The key of the line said when one is larger, with `{name}`: the host's words. */
  tooLargeKey: string;
}

/** What the model is told in the browser mode: how to work, the names of the operations it may call, and those operations. */
export interface AssistantBrowserContext {
  instructions: string;
  index: string;
  operations: { name: string; kind: 'query' | 'command'; risk: string | null }[];
}

/** The host's browser mode: the model's calls are done in the browser, by the host's tools and with the person's session. */
export interface AssistantBrowser {
  /** The route a turn of this mode is POSTed to (same origin). */
  turnUrl: string;
  /** Reads what the model is told, once for each message of the person. */
  context: (client: LiveClient) => Promise<AssistantBrowserContext>;
  /** The host's tools, read for each round and offered with those of the open pages. */
  tools: (client: LiveClient) => readonly AssistantPageTool[];
  /** Whether it is the chat's only mode: the host has no server's, and every conversation, the panel's and each page's,
   *  goes through this one. */
  only?: boolean;
}

/** A page of the host outside the app (the person's account on erplora.com) and the key of its name. */
export interface OutsidePage {
  url: string;
  nameKey: string;
}

export interface AssistantConfig {
  /** The route a turn is POSTed to (same origin). */
  turnUrl: string;
  /** The second mode of the chat, which the person may choose (or the only one, with its `only`); without it there is only
   *  the server's. */
  browser?: AssistantBrowser;
  /** The files the host's tools take as they are, beside what erplora.com reads; none when not given. */
  toolFiles?: readonly AssistantToolFile[];
  /** Saves a file a read handed in the chat (a CSV export) where the host's screens save their downloads, also inside
   *  its installed app, saying what it must with the panel's `t` (the host's words too); without it, the chat offers
   *  no file. */
  saveFile?: (filename: string, file: Blob, t: (key: string, values?: Record<string, unknown>) => string) => Promise<unknown>;
  /** The pass of a request being repeated after an approval, sent as `X-Elevation-Token`. */
  elevationToken?: () => string | undefined;
  approval?: AssistantApproval;
  /** Whether the host's turn takes each attached image with its file name (`filename`, beside `image_url`), so that its
   *  tools may keep the image whole (the Hub, in Files): its server names it to the model and gives erplora.com the
   *  part without it. Without it, an image goes as erplora.com takes it, without its name. */
  imageNames?: boolean;
  /** Whether the answer is the model's last message alone, the one that asks for no tool (erplora.com's panel): what it
   *  writes beside the tools it asks for is seen while it writes it and leaves the bubble when that round ends. Without
   *  it, each round writes its own paragraph into the same bubble, as the Hub's summary that goes with a card. */
  lastMessageOnly?: boolean;
  /** Reads the month's allowance; rejects when it cannot be read (then the panel says nothing of it). */
  usage?: (client: LiveClient) => Promise<AssistantUsage>;
  /** Sends the report of an answer; without it, no «Report a problem». */
  report?: (client: LiveClient, report: AssistantReportInput) => Promise<unknown>;
  /** Who sees the assistant's button; everyone signed in when not given. */
  canUse?: (session: ShellSession) => boolean;
  /** Who may upgrade the plan (only ever offered on the web); nobody when not given. */
  canUpgrade?: (session: ShellSession) => boolean;
  planUrl?: () => string;
  /** Takes the click of «Upgrade plan», inside the click: the host may stop the link (`preventDefault`) and open it its
   *  own way (the Hub, with a pass that signs in). When it leaves the click alone, or without it, the link opens `planUrl`.
   *  A failure goes to the app's error handler; a host that already stopped the link still has to open something. */
  openPlan?: (client: LiveClient, event: Event) => void;
  /** The key of the verb of a write, by its operation (`<app>.<entity>.<action>`); «Do this» when not given. */
  verbKey?: (operation: string) => string;
  /** The key of the name of a platform screen a receipt names (the server's `screen`); none: the app's name. */
  placeKey?: (screen: string | undefined) => string | null;
  /** The key of the name of a platform screen by its path (`/settings`); none: the menu's name. */
  screenKey?: (path: string) => string | null;
  /** The pages outside the app an answer may take the person to, with «Go to …» in another tab; any other address of an
   *  answer leads nowhere. */
  outsidePages?: () => readonly OutsidePage[];
  /** The key of the line said instead of «Upgrade plan» to whoever may not upgrade, under a spent allowance or a plan
   *  without the assistant; when not given, the line asks whoever runs the business to upgrade. */
  spentNoteKey?: string;
}

let current: AssistantConfig | undefined;

/** Sets the host's configuration (`undefined` forgets it: a test's own). */
export function configureAssistant(config: AssistantConfig | undefined): void {
  current = config;
}

export function assistantConfig(): AssistantConfig {
  if (!current) throw new Error('assistant: configureAssistant() was not called before the assistant was used');
  return current;
}

export function verbKeyOf(config: AssistantConfig, operation: string): string {
  return config.verbKey?.(operation) ?? 'assistant.card.other';
}

export function spentNoteKeyOf(config: AssistantConfig): string {
  return config.spentNoteKey ?? 'assistant.askOwner';
}

/** What a spent allowance or a plan without the assistant offers this person: «Upgrade plan» (`link`) to whoever may
 *  upgrade, on the web, with the plan's page; the host's line (`note`) to whoever may not; and nothing (`none`) to whoever
 *  may upgrade but not from here (the installed app, or no plan's page came), who is never told to ask the owner. */
export type PlanOffer = 'link' | 'note' | 'none';

export function planOfferOf(mayUpgrade: boolean, onWeb: boolean, planUrl: string): PlanOffer {
  if (!mayUpgrade) return 'note';
  return onWeb && planUrl !== '' ? 'link' : 'none';
}
