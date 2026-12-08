import { afterEach, describe, expect, it } from 'vitest';

import { FakeRecognition } from './__tests__/speech';
import type { AssistantToolFile } from './config';
import {
  acceptOf,
  browserVoice,
  canDictate,
  fileProblem,
  finalWordsOf,
  MAX_FILE_BYTES,
  MAX_QUESTION_BYTES,
  mimeOf,
} from './input';

const MB = 1024 * 1024;
const file = (name: string, type: string, size = 10) => ({ name, type, size });

describe('files', () => {
  it('the types erplora.com reads, by type or by extension when the browser gives none', () => {
    expect(mimeOf(file('a.png', 'image/png'))).toBe('image/png');
    expect(mimeOf(file('notes.md', ''))).toBe('text/markdown');
    expect(mimeOf(file('data.csv', ''))).toBe('text/csv');
    expect(mimeOf(file('x.json', ''))).toBe('application/json');
    expect(mimeOf(file('carta.docx', ''))).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    expect(mimeOf(file('libro.xlsx', ''))).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(acceptOf()).toContain('.docx');
    expect(acceptOf()).toContain('application/pdf');
  });

  it('takes what it reads and says why it refuses the rest', () => {
    expect(fileProblem(file('menu.pdf', 'application/pdf', 2 * MB), 0)).toBeNull();
    expect(fileProblem(file('foto.heic', 'image/heic'), 0)).toEqual({ key: 'assistant.files.unsupported', values: { name: 'foto.heic' } });
    expect(fileProblem(file('viejo.doc', 'application/msword'), 0)).toEqual({ key: 'assistant.files.unsupported', values: { name: 'viejo.doc' } });
    // The limit the sentence promises («8 MB at most per file»), pinned in bytes: not the constant against itself.
    expect(MAX_FILE_BYTES).toBe(8 * MB);
    expect(fileProblem(file('full.pdf', 'application/pdf', 8 * MB), 0)).toBeNull();
    expect(fileProblem(file('big.pdf', 'application/pdf', 8 * MB + 1), 0)).toEqual({
      key: 'assistant.files.tooLarge',
      values: { name: 'big.pdf' },
    });
    expect(fileProblem(file('c.pdf', 'application/pdf', 3 * MB), MAX_QUESTION_BYTES - 2 * MB)).toEqual({
      key: 'assistant.files.tooMuch',
      values: {},
    });
  });

  // The Hub's copy of a business: its tool takes the file as it is, with its own limit and its own words.
  const ZIP: AssistantToolFile = { extension: '.zip', mime: 'application/zip', maxBytes: 20 * MB, tooLargeKey: 'host.files.tooBig' };

  it('a file the host\'s tools take is offered and recognised only for that host', () => {
    expect(acceptOf().split(',')).not.toContain('.zip');
    expect(acceptOf([ZIP]).split(',')).toEqual([...acceptOf().split(','), '.zip', 'application/zip']);
    expect(mimeOf(file('copia.blueprint.zip', ''), [ZIP])).toBe('application/zip');
    // Windows names a zip its own way: its ending says what it is.
    expect(mimeOf(file('copia.blueprint.zip', 'application/x-zip-compressed'), [ZIP])).toBe('application/zip');
    expect(mimeOf(file('copia.blueprint.zip', 'application/zip'), [ZIP])).toBe('application/zip');
    expect(fileProblem(file('copia.blueprint.zip', 'application/zip'), 0)).toEqual({
      key: 'assistant.files.unsupported',
      values: { name: 'copia.blueprint.zip' },
    });
  });

  it('a file the host\'s tools take has the host\'s limit and says so in the host\'s words', () => {
    expect(fileProblem(file('copia.blueprint.zip', 'application/zip', 20 * MB), 0, [ZIP])).toBeNull();
    expect(fileProblem(file('copia.blueprint.zip', 'application/zip', 20 * MB + 1), 0, [ZIP])).toEqual({
      key: 'host.files.tooBig',
      values: { name: 'copia.blueprint.zip' },
    });
    expect(fileProblem(file('copia.blueprint.zip', 'application/zip', 3 * MB), MAX_QUESTION_BYTES - 2 * MB, [ZIP])).toEqual({
      key: 'assistant.files.tooMuch',
      values: {},
    });
    // What erplora.com reads keeps its own limit beside it.
    expect(fileProblem(file('big.pdf', 'application/pdf', 8 * MB + 1), 0, [ZIP])?.key).toBe('assistant.files.tooLarge');
  });
});

const sentence = (words: string, final: boolean) => ({ isFinal: final, 0: { transcript: words } });

describe('dictation', () => {
  afterEach(() => {
    const scope = globalThis as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    delete scope.SpeechRecognition;
    delete scope.webkitSpeechRecognition;
  });

  it('only where the browser recognises speech', () => {
    expect(canDictate({ SpeechRecognition: FakeRecognition })).toBe(true);
    expect(canDictate({ SpeechRecognition: undefined })).toBe(false);
  });

  it('not inside the installed app: its view may have the speech recognition and hear nothing', () => {
    const win = window as unknown as { __TAURI__?: unknown };
    win.__TAURI__ = { core: { invoke: () => Promise.resolve(null) } };
    try {
      expect(canDictate({ SpeechRecognition: FakeRecognition })).toBe(false);
    } finally {
      delete win.__TAURI__;
    }
  });

  it("the browser's recognition: Chrome's, under either of its names, or none", () => {
    expect(browserVoice()).toEqual({ SpeechRecognition: undefined });
    const scope = globalThis as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    scope.webkitSpeechRecognition = FakeRecognition;
    expect(browserVoice()).toEqual({ SpeechRecognition: FakeRecognition });
    scope.SpeechRecognition = String;
    expect(browserVoice()).toEqual({ SpeechRecognition: String });
  });

  it('the words a recognition finished hearing, from the sentence it was last told of', () => {
    const event = {
      resultIndex: 1,
      results: [sentence('dos cafés', true), sentence('y una', false), sentence('tarta', true)],
    };
    expect(finalWordsOf(event)).toBe('tarta');
  });

  it('no words while it is still making them out', () => {
    expect(finalWordsOf({ resultIndex: 0, results: [sentence('dos', false)] })).toBe('');
  });
});
