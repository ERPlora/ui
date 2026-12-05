import { describe, expect, it } from 'vitest';

import { asked, assistantWith, CARD, CREATE, done, hub, LIST, onCard } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import { groundingNotices } from './grounding';
import { parseMarkdown } from './markdown';

/** A host whose answer is the model's last message alone (`lastMessageOnly`): erplora.com's panel. */
const lastOnly = (post: Parameters<typeof assistantWith>[0], storage = memoryStorage()) => assistantWith(post, storage, memoryStorage(), { lastMessageOnly: true });
const note = (text: string, call = LIST) => ({ ...asked(call), content: text });

describe('with `lastMessageOnly`, the answer is the last message of the model, the one that asks for no tool', () => {
  it('what it wrote beside the reads it asked for is not left in the bubble; the conversation keeps it for the model', async () => {
    const { post } = hub(
      [{ type: 'text', text: "I need the tables, so I'll list them." }, done({ append: [note("I need the tables, so I'll list them.")], pending: [LIST], continuation: 'tok' })],
      [
        { type: 'executed', call_id: 'r1', name: 'demo.item.list', app: 'demo', kind: 'query', outcome: 'ok', code: '' },
        { type: 'text', text: 'Tienes 3.' },
        done({ append: [{ role: 'tool', tool_call_id: 'r1', content: '{"rows":[]}' }, { role: 'assistant', content: 'Tienes 3.' }] }),
      ],
    );
    const storage = memoryStorage();
    const assistant = lastOnly(post, storage);
    await assistant.ask('¿Cuántas mesas?');
    expect(assistant.state.thread.bubbles.filter((b) => b.role === 'assistant').map((b) => b.text)).toEqual(['Tienes 3.']);
    expect(assistant.state.thread.conversation.slice(1)).toEqual([
      note("I need the tables, so I'll list them."),
      { role: 'tool', tool_call_id: 'r1', content: '{"rows":[]}' },
      { role: 'assistant', content: 'Tienes 3.' },
    ]);
    expect(assistantWith(hub().post, storage).state.thread.bubbles.at(-1)!.text).toBe('Tienes 3.');
  });

  it('what it wrote beside the change that waits on its card is not left either: the answer after the card is', async () => {
    const { post } = hub(
      [{ type: 'text', text: 'The pending offer is there. Withdrawing it now.' }, done({ append: [note('The pending offer is there. Withdrawing it now.', CREATE)], pending: [CREATE] })],
      onCard(),
      [
        { type: 'executed', call_id: 'c1', name: 'demo.item.create', app: 'demo', kind: 'command', outcome: 'cancelled', code: '' },
        { type: 'text', text: 'No lo he hecho.' },
        done(),
      ],
    );
    const assistant = lastOnly(post);
    await assistant.ask('retira la propuesta');
    expect([assistant.state.confirm?.card, assistant.state.thread.bubbles.at(-1)!.text]).toEqual([CARD, '']);
    await assistant.decide(false);
    expect(assistant.state.thread.bubbles.at(-1)!.text).toBe('No lo he hecho.');
  });

  it('the last message is the answer whole, its list and paragraphs as it wrote them', async () => {
    const { post } = hub(
      [{ type: 'text', text: '- Mesa 1\n' }, done({ append: [note('- Mesa 1\n')], pending: [LIST] })],
      [{ type: 'text', text: '' }, done({ append: [asked(LIST)], pending: [LIST] })],
      [{ type: 'text', text: '- Mesa 1\n' }, { type: 'text', text: '\nHay una. ¿Algo más?' }, done()],
    );
    const assistant = lastOnly(post);
    await assistant.ask('lista');
    const text = assistant.state.thread.bubbles.at(-1)!.text;
    expect(text).toBe('- Mesa 1\n\nHay una. ¿Algo más?');
    expect(parseMarkdown(text).map((block) => block.kind)).toEqual(['list', 'paragraph']);
  });

  it('a turn whose last message says nothing is silent, not the working notes before it', async () => {
    const { post } = hub([{ type: 'text', text: 'Let me check.' }, done({ append: [note('Let me check.')], pending: [LIST] })], [done()]);
    const assistant = lastOnly(post);
    await assistant.ask('¿Cuántas?');
    expect(assistant.state.thread.bubbles.at(-1)).toMatchObject({ text: '', done: true });
  });

  it('«Stop» while its reads run leaves none of the notes before it', async () => {
    const { post } = hub([{ type: 'text', text: 'Let me check.' }, done({ append: [note('Let me check.')], pending: [LIST], continuation: 'tok' })], new DOMException('aborted', 'AbortError'));
    const assistant = lastOnly(post);
    await assistant.ask('¿Cuántas?');
    expect(assistant.state.thread.bubbles.at(-1)).toMatchObject({ text: '', stopped: true });
  });

  it('what it says is checked on the answer: a working note claims no change', async () => {
    const answer = 'Ve a [Informes](/reports).';
    const { post } = hub([{ type: 'text', text: 'He creado Mesa 4.' }, done({ append: [note('He creado Mesa 4.')], pending: [LIST] })], [{ type: 'text', text: answer }, done()]);
    const assistant = lastOnly(post);
    await assistant.ask('crea Mesa 4');
    const checked = groundingNotices({ answer, executed: [], results: [], question: 'crea Mesa 4', screenExists: (path) => path === '/settings' });
    expect(checked).toEqual(['unknown_screen']);
    expect(assistant.state.thread.bubbles.at(-1)!.notices).toEqual(checked);
  });
});
