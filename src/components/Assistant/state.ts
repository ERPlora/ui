// One per tab: it outlives the panel's component (remounted when the person changes) and a turn goes on while the panel
// is closed. A question goes out with the whole conversation and its answer arrives into one bubble, from every round
// of its turn (`./turn`); a write stops on its card until `decide`.
import { reactive } from 'vue';

import type { LiveClient } from '../../sdk/live-client';
import { browserTurns, threadFor } from './browserMode';
import { assistantConfig } from './config';
import {
  type Bubble,
  clearThread,
  clearThreads,
  type ContentPart,
  emptyThread,
  HISTORY_KEY,
  loadThread,
  saveThread,
  withoutUnansweredCalls,
} from './history';
import { pageNow } from './pageTools';
import { type Decision, postTurn } from './stream';
import { run, type TurnContext, type TurnDeps, type TurnState } from './turn';

export const OPEN_KEY = 'erplora.assistant.open';

export interface Attachment {
  name: string;
  mime: string;
  /** Base64, without the `data:` prefix. */
  data: string;
}

export interface AssistantState extends TurnState {
  open: boolean;
  /** What the person is writing and attaching, not sent yet. */
  draft: string;
  files: Attachment[];
}

export interface AssistantDeps extends TurnDeps {
  openStorage?: Storage;
  id?: () => string;
}

/** The tab's assistant: what its turns share, and what only the panel uses. */
interface Session extends TurnContext {
  state: AssistantState;
  openStorage?: Storage;
  id: () => string;
}

function readOpen(storage: Storage | undefined): boolean {
  try {
    return storage?.getItem(OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

function contentOf(text: string, files: Attachment[]): string | ContentPart[] {
  if (files.length === 0) return text;
  const parts: ContentPart[] = text ? [{ type: 'text', text }] : [];
  for (const file of files) {
    if (file.mime.startsWith('image/')) {
      parts.push({ type: 'image_url', image_url: { url: `data:${file.mime};base64,${file.data}` }, filename: file.name });
    } else {
      parts.push({ type: 'input_file', filename: file.name, mime_type: file.mime, data: file.data });
    }
  }
  return parts;
}

function setOpen(s: Session, open: boolean): void {
  s.state.open = open;
  try {
    s.openStorage?.setItem(OPEN_KEY, open ? '1' : '0');
  } catch {
    // A storage that refuses: the panel stays as it is until the page reloads.
  }
}

function abort(s: Session): void {
  s.controller?.abort();
  s.controller = null;
  s.answer = null;
}

function reset(s: Session, user: string): void {
  const { state } = s;
  abort(s);
  s.turn = null;
  state.thread = threadFor(emptyThread(user), s.browser?.mode(), s.browser?.only);
  state.busy = false;
  state.confirm = null;
  state.draft = '';
  state.files = [];
}

/** The person of the session: another one than the thread's starts empty, with the panel closed. */
function forUser(s: Session, user: string): void {
  if (s.state.thread.user === user) return;
  const changed = s.state.thread.user !== '';
  reset(s, user);
  s.state.thread = threadFor(loadThread(s.storage, user, s.historyKey), s.browser?.mode(), s.browser?.only);
  if (changed) setOpen(s, false);
}

/** The empty bubble of the answer to `question`, and its turn. */
function begin(s: Session, question: string): void {
  const bubble: Bubble = { id: s.id(), role: 'assistant', text: '', files: [], notices: [], done: false, question };
  s.state.thread.bubbles.push(bubble);
  // The reactive copy: what the frames write is what the panel paints.
  s.turn = {
    bubble: s.state.thread.bubbles.at(-1)!, question, pending: [], continuation: null, executed: [], results: [], web: false,
    lastMessageOnly: s.lastMessageOnly, pageNow: pageNow(),
  };
}

async function ask(s: Session, text: string, options: { setup?: boolean }): Promise<void> {
  const { state } = s;
  const question = text.trim();
  const files = [...state.files];
  if (state.busy || (!question && files.length === 0)) return;
  if (options.setup) state.thread.setup = true;
  state.thread.bubbles.push({ id: s.id(), role: 'user', text: question, files: files.map((file) => file.name), notices: [], done: true });
  state.thread.conversation = [...withoutUnansweredCalls(state.thread.conversation), { role: 'user', content: contentOf(question, files) }];
  state.draft = '';
  state.files = [];
  begin(s, question);
  saveThread(s.storage, state.thread, s.historyKey);
  await run(s);
}

/** The person's answer to the card: yes (with what it typed), no, or «Cancel all» (`stop`). */
async function decide(s: Session, answer: Omit<Decision, 'call_id'>): Promise<void> {
  if (!s.state.confirm || !s.turn) return;
  const decision = { call_id: s.state.confirm.call.call_id, ...answer };
  const waiting = s.answer;
  s.state.confirm = null;
  s.answer = null;
  if (waiting) waiting(decision);
  else await run(s, decision);
}

/** «Stop»: the request in flight is aborted (what was written stays); a card waiting is cancelled with the rest. */
function stop(s: Session): void {
  if (s.state.confirm) {
    void decide(s, { accepted: false, typed: '', stop: true });
    return;
  }
  abort(s);
}

/** Ask the last question again, after a failure. */
async function retry(s: Session): Promise<void> {
  const { state } = s;
  if (state.busy) return;
  const last = state.thread.bubbles.at(-1);
  if (!last || last.role !== 'assistant' || !last.error) return;
  const question = last.question ?? '';
  state.thread.bubbles.pop();
  const conversation = withoutUnansweredCalls(state.thread.conversation);
  if (conversation.at(-1)?.role !== 'user') conversation.push({ role: 'user', content: question });
  state.thread.conversation = conversation;
  begin(s, question);
  await run(s);
}

function newConversation(s: Session): void {
  reset(s, s.state.thread.user);
  clearThread(s.storage, s.historyKey);
}

/** Forget everything of this tab (signing out). */
function forget(s: Session): void {
  reset(s, '');
  clearThread(s.storage, s.historyKey);
}

function openForSetup(s: Session): void {
  s.state.thread.setup = true;
  setOpen(s, true);
  saveThread(s.storage, s.state.thread, s.historyKey);
}

export function createAssistant(deps: AssistantDeps) {
  const state = reactive<AssistantState>({
    open: readOpen(deps.openStorage),
    thread: threadFor(emptyThread(''), deps.browser?.mode(), deps.browser?.only),
    busy: false,
    confirm: null,
    usage: null,
    draft: '',
    files: [],
  });
  const s: Session = {
    state,
    post: deps.post,
    approval: deps.approval,
    browser: deps.browser,
    imageNames: deps.imageNames,
    lastMessageOnly: deps.lastMessageOnly,
    storage: deps.storage,
    historyKey: deps.historyKey,
    openStorage: deps.openStorage,
    id: deps.id ?? (() => globalThis.crypto.randomUUID()),
    screenExists: () => true,
    turn: null,
    controller: null,
    answer: null,
  };
  return {
    state,
    forUser: (user: string) => forUser(s, user),
    setOpen: (open: boolean) => setOpen(s, open),
    toggle: () => setOpen(s, !state.open),
    ask: (text: string, options: { setup?: boolean } = {}) => ask(s, text, options),
    decide: (accepted: boolean, typed = '', stop = false) => decide(s, { accepted, typed, stop }),
    stop: () => stop(s),
    retry: () => retry(s),
    newConversation: () => newConversation(s),
    forget: () => forget(s),
    openForSetup: () => openForSetup(s),
    setScreenCheck(check: (path: string) => boolean) {
      s.screenExists = check;
    },
    /** The page's client, which the turns of the browser mode call the API with. */
    setClient: (client: LiveClient) => s.browser?.setClient(client),
  };
}

export type Assistant = ReturnType<typeof createAssistant>;

/** The browser's storage, where it can be reached (never in a page that blocks it). */
export function browserStorage(name: 'sessionStorage' | 'localStorage'): Storage | undefined {
  try {
    return globalThis[name];
  } catch {
    return undefined;
  }
}

let shared: Assistant | undefined;

/** The assistants of the pages with a conversation of their own, by the name of the page. */
const pages = new Map<string, Assistant>();

/** How the tab's turns go out, as the host configured them, and where they are kept. */
function tabDeps(): AssistantDeps {
  const config = assistantConfig();
  return {
    post: (body, options) => postTurn(body, { ...options, url: config.turnUrl, elevationToken: config.elevationToken }),
    approval: config.approval,
    imageNames: config.imageNames,
    lastMessageOnly: config.lastMessageOnly,
    storage: browserStorage('sessionStorage'),
  };
}

/** The tab's assistant: the same for every component and every mount, posting as the host configured it. */
export function useAssistant(): Assistant {
  if (!shared) {
    const { browser } = assistantConfig();
    const openStorage = browserStorage('localStorage');
    shared = createAssistant({ ...tabDeps(), openStorage, browser: browser && browserTurns(browser, { storage: openStorage }) });
  }
  return shared;
}

/** The assistant of the page named `scope` (a report's notebook): it posts as the tab's, but its conversation is its
 *  own, kept in the tab under its own key, and it never opens the panel. The same for every mount of that page. It goes
 *  through the browser mode only where that is the only one. */
export function pageAssistant(scope: string): Assistant {
  let assistant = pages.get(scope);
  if (!assistant) {
    const { browser } = assistantConfig();
    const only = browser?.only ? browserTurns(browser, { storage: undefined }) : undefined;
    assistant = createAssistant({ ...tabDeps(), historyKey: `${HISTORY_KEY}.${scope}`, browser: only });
    pages.set(scope, assistant);
  }
  return assistant;
}

/** Puts `instance` as the tab's assistant (a test's own), or forgets it (`undefined`). */
export function installAssistant(instance: Assistant | undefined): void {
  shared = instance;
}

/** Signing out forgets the conversations of the tab, the panel's and each page's, even if they were never opened. */
export function forgetAssistant(): void {
  shared?.forget();
  for (const page of pages.values()) page.forget();
  pages.clear();
  clearThreads(browserStorage('sessionStorage'));
}
