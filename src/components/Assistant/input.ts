// The limits mirror what erplora.com accepts (the SaaS's assistant/attachments.py): files of the types it reads, at
// most 8 MB each (its door takes about 9) and 20 MB per question. A file the host's own tools take (`AssistantConfig.toolFiles`)
// has the host's limit instead.
import { nativeBridge } from '../../shell/native-bridge';
import type { AssistantToolFile } from './config';

export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_QUESTION_BYTES = 20 * 1024 * 1024;
export const MAX_RECORDING_MS = 120_000;

const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const SHEET = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const IMAGES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const BY_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  docx: WORD,
  xlsx: SHEET,
  txt: 'text/plain',
  csv: 'text/csv',
  md: 'text/markdown',
  json: 'application/json',
};
const READ = new Set([...IMAGES, 'application/pdf', WORD, SHEET, 'text/plain', 'text/csv', 'text/markdown', 'application/json']);

const READ_ACCEPT = [...IMAGES, 'application/pdf', '.docx', '.xlsx', '.txt', '.csv', '.md', '.json'];

/** The file picker's `accept`: what erplora.com reads and what the host's tools take. */
export function acceptOf(tools: readonly AssistantToolFile[] = []): string {
  return [...READ_ACCEPT, ...tools.flatMap((tool) => [tool.extension, tool.mime])].join(',');
}

function extension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

function toolOf(file: { name: string }, tools: readonly AssistantToolFile[]): AssistantToolFile | undefined {
  const name = file.name.toLowerCase();
  return tools.find((tool) => name.endsWith(tool.extension.toLowerCase()));
}

/** The file's type, by its extension when the browser gives none (a `.md` or a `.csv` often come without) or one
 *  the host's tool does not name (Windows calls a zip `application/x-zip-compressed`). */
export function mimeOf(file: { name: string; type: string }, tools: readonly AssistantToolFile[] = []): string {
  const tool = toolOf(file, tools);
  if (tool) return tool.mime;
  const type = file.type.split(';')[0].trim().toLowerCase();
  return type && READ.has(type) ? type : (BY_EXTENSION[extension(file.name)] ?? type);
}

export interface Problem {
  key: string;
  values: Record<string, unknown>;
}

/** Why `file` cannot go with the question that already carries `total` bytes, or `null`. */
export function fileProblem(
  file: { name: string; type: string; size: number },
  total: number,
  tools: readonly AssistantToolFile[] = [],
): Problem | null {
  const tool = toolOf(file, tools);
  if (tool && file.size > tool.maxBytes) return { key: tool.tooLargeKey, values: { name: file.name } };
  if (!tool && !READ.has(mimeOf(file))) return { key: 'assistant.files.unsupported', values: { name: file.name } };
  if (!tool && file.size > MAX_FILE_BYTES) return { key: 'assistant.files.tooLarge', values: { name: file.name } };
  if (total + file.size > MAX_QUESTION_BYTES) return { key: 'assistant.files.tooMuch', values: {} };
  return null;
}

/** How many bytes a base64 text stands for. */
export function bytesOf(data: string): number {
  return Math.floor((data.length * 3) / 4);
}

export interface VoiceEnv {
  /** The browser's speech recognition (the Web Speech API: `SpeechRecognition`, `webkitSpeechRecognition` in Chrome);
   *  none where the browser has none. */
  SpeechRecognition?: SpeechRecognitionCtor;
}

/** A sentence the browser heard; `0` is its only reading. */
export interface SpeechResult {
  isFinal: boolean;
  [index: number]: { transcript: string };
}

export interface SpeechResultEvent {
  /** The first sentence of the event: the ones before it were told of already. */
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}

/** What a dictation needs of the browser's speech recognition. */
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onresult: ((event: SpeechResultEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** The browser's speech recognition, when it has it. */
export function browserVoice(): VoiceEnv {
  const scope = globalThis as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const Candidate = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  return { SpeechRecognition: typeof Candidate === 'function' ? (Candidate as SpeechRecognitionCtor) : undefined };
}

/** Only in a browser: the installed app's view may have the speech recognition and still hear nothing. */
export function canDictate(env: VoiceEnv): boolean {
  return typeof env.SpeechRecognition === 'function' && nativeBridge() === null;
}

/** The words a recognition finished hearing in `event`, joined; none while it is still making them out. */
export function finalWordsOf(event: SpeechResultEvent): string {
  const words: string[] = [];
  for (let i = event.resultIndex; i < event.results.length; i += 1) {
    const sentence = event.results[i];
    if (sentence?.isFinal) words.push((sentence[0]?.transcript ?? '').trim());
  }
  return words.join(' ').trim();
}
