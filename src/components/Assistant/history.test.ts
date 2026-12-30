import { describe, expect, it } from 'vitest';

import { memoryStorage } from './__tests__/mount-assistant';
import {
  attachedFiles,
  type ChatMessage,
  clearThread,
  clearThreads,
  emptyThread,
  HISTORY_KEY,
  loadThread,
  saveThread,
  type Thread,
  withoutUnansweredCalls,
} from './history';

function thread(fields: Partial<Thread> = {}): Thread {
  return {
    ...emptyThread('u1'),
    conversation: [{ role: 'user', content: 'hola' }, { role: 'assistant', content: 'Hola, Ana' }],
    bubbles: [
      { id: 'b1', role: 'user', text: 'hola', files: [], notices: [], done: true },
      { id: 'b2', role: 'assistant', text: 'Hola, Ana', files: [], notices: [], done: true },
    ],
    ...fields,
  };
}

describe('the thread of a tab', () => {
  it('starts empty when nothing was kept', () => {
    expect(loadThread(memoryStorage(), 'u1')).toEqual(emptyThread('u1'));
  });

  it('is kept and read back after a reload, in the same tab', () => {
    const storage = memoryStorage();
    saveThread(storage, thread());
    expect(loadThread(storage, 'u1')).toEqual(thread());
  });

  it('is of the server’s mode when it was kept without one, or with one nobody knows', () => {
    const storage = memoryStorage();
    for (const mode of [undefined, 'other']) {
      storage.setItem(HISTORY_KEY, JSON.stringify({ ...thread(), mode }));
      expect(loadThread(storage, 'u1')).toEqual(thread({ mode: 'server' }));
    }
    saveThread(storage, thread({ mode: 'browser' }));
    expect(loadThread(storage, 'u1').mode).toBe('browser');
  });

  it('is never another person’s: who comes in after a switch starts empty, and the old one is gone', () => {
    const storage = memoryStorage();
    saveThread(storage, thread());
    expect(loadThread(storage, 'u2')).toEqual(emptyThread('u2'));
    expect(storage.getItem(HISTORY_KEY)).toBeNull();
  });

  it('a broken thread starts empty, without throwing', () => {
    const storage = memoryStorage();
    storage.setItem(HISTORY_KEY, '{not json');
    expect(loadThread(storage, 'u1')).toEqual(emptyThread('u1'));
  });

  it('an answer cut by a reload is kept as cut, never dots forever', () => {
    const storage = memoryStorage();
    saveThread(storage, thread({ bubbles: [{ id: 'b1', role: 'assistant', text: 'Tienes', files: [], notices: [], done: false }] }));
    expect(loadThread(storage, 'u1').bubbles[0]).toMatchObject({ text: 'Tienes', done: true, error: 'assistant.cut' });
  });

  it('keeps the name of an attachment, not its data (it went with its question)', () => {
    const storage = memoryStorage();
    const withFile = thread({
      conversation: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'lee esto' },
            { type: 'input_file', filename: 'carta.pdf', mime_type: 'application/pdf', data: 'JVBERi0x' },
            { type: 'image_url', image_url: { url: 'data:image/png;base64,iVBOR' }, filename: 'foto.png' },
          ],
        },
      ],
    });
    saveThread(storage, withFile);
    expect(loadThread(storage, 'u1').conversation[0].content).toEqual([
      { type: 'text', text: 'lee esto' },
      { type: 'text', text: '[Attached: carta.pdf]' },
      { type: 'text', text: '[Attached: foto.png]' },
    ]);
    expect(storage.getItem(HISTORY_KEY)).not.toContain('JVBERi0x');
    expect(attachedFiles(withFile.conversation)).toEqual([
      { name: 'carta.pdf', mime: 'application/pdf', data: 'JVBERi0x' },
      { name: 'foto.png', mime: 'image/png', data: 'iVBOR' },
    ]);
    expect(attachedFiles(loadThread(storage, 'u1').conversation)).toEqual([]);
  });

  it('keeps a file the assistant handed by its name, never its content: the tab still has it until it reloads', () => {
    const storage = memoryStorage();
    const file = { filename: 'customers.csv', content_type: 'text/csv', content: 'name,email\nLucía,lucia@example.com\n' };
    const handed = thread({ bubbles: [{ id: 'b2', role: 'assistant', text: 'Aquí lo tienes.', files: [], notices: [], done: true, handed: [file] }] });
    saveThread(storage, handed);
    expect(loadThread(storage, 'u1').bubbles[0].handed).toEqual([{ filename: 'customers.csv', content_type: 'text/csv' }]);
    expect(storage.getItem(HISTORY_KEY)).not.toContain('lucia@example.com');
    expect(handed.bubbles[0].handed).toEqual([file]);
  });

  it('a storage that refuses (private mode, full) is ignored: the thread lives on in memory', () => {
    const refusing = { ...memoryStorage(), setItem: () => { throw new Error('QuotaExceededError'); } } as Storage;
    expect(() => saveThread(refusing, thread())).not.toThrow();
  });

  it('clearing it removes it', () => {
    const storage = memoryStorage();
    saveThread(storage, thread());
    clearThread(storage);
    expect(storage.getItem(HISTORY_KEY)).toBeNull();
  });
});

describe('the thread of a page with its own conversation', () => {
  const NOTEBOOK = `${HISTORY_KEY}.reports.notebook.r1`;

  it('is kept under its own key, apart from the chat of the tab', () => {
    const storage = memoryStorage();
    saveThread(storage, thread(), NOTEBOOK);
    expect(storage.getItem(HISTORY_KEY)).toBeNull();
    expect(loadThread(storage, 'u1')).toEqual(emptyThread('u1'));
    expect(loadThread(storage, 'u1', NOTEBOOK)).toEqual(thread());
    clearThread(storage, NOTEBOOK);
    expect(storage.getItem(NOTEBOOK)).toBeNull();
  });

  it('every one of them goes when the tab forgets its threads, and nothing else does', () => {
    const storage = memoryStorage();
    saveThread(storage, thread());
    saveThread(storage, thread(), NOTEBOOK);
    saveThread(storage, thread(), `${HISTORY_KEY}.reports.notebook.r2`);
    storage.setItem('erplora.device', 'd1');
    storage.setItem(`${HISTORY_KEY}s`, 'not a thread');
    clearThreads(storage);
    expect(Array.from({ length: storage.length }, (_, index) => storage.key(index))).toEqual(['erplora.device', `${HISTORY_KEY}s`]);
  });
});

describe('the calls of a turn that never got their result', () => {
  const call = (id: string) => ({ id, type: 'function' as const, function: { name: 'demo__item__list', arguments: '{}' } });

  it('go, with a message of the model they leave empty; what was said and what ran stay', () => {
    const conversation: ChatMessage[] = [
      { role: 'user', content: 'hola' },
      { role: 'assistant', content: '', tool_calls: [call('r1'), call('r2')] },
      { role: 'tool', tool_call_id: 'r1', content: '{"rows":[]}' },
      { role: 'assistant', content: 'Miro las mesas.', tool_calls: [call('r3')] },
      { role: 'assistant', content: '', tool_calls: [call('r4')] },
    ];
    expect(withoutUnansweredCalls(conversation)).toEqual([
      { role: 'user', content: 'hola' },
      { role: 'assistant', content: '', tool_calls: [call('r1')] },
      { role: 'tool', tool_call_id: 'r1', content: '{"rows":[]}' },
      { role: 'assistant', content: 'Miro las mesas.' },
    ]);
  });

  it('a conversation where every call got its result is left as it is', () => {
    const conversation: ChatMessage[] = thread().conversation;
    expect(withoutUnansweredCalls(conversation)).toEqual(conversation);
  });
});
