import { describe, expect, it } from 'vitest';

import { assistantWith, hub } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import { asks, heard, openPage, PROPOSE, proposeTool, says, turnWith } from './__tests__/page-tools';
import { loadThread } from './history';
import type { PageCall } from './pageTools';
import { type AssistantPageReceipt, pageReply, type RanOperation } from './pageReply';
import type { PendingCall } from './stream';

const REVIEWED: AssistantPageReceipt = {
  icon: 'ion:search-outline',
  key: 'host.reviewed',
  values: { name: 'Lucía Ferrer' },
  links: [
    { title: 'Cena de Navidad del equipo', date: '2025-12-18', path: '/email_inbox/inbox/1' },
    { title: 'Comida de verano', date: '2026-06-24', path: '/email_inbox/inbox/2' },
  ],
};
const SEE_DRAFT = 'host.seeDraft';

describe('a page tool that answers with a reply', () => {
  it('the model hears its answer and nothing of what the panel shows', async () => {
    const tool = proposeTool(() => pageReply({ answer: { written: true }, receipt: REVIEWED, seeOnPage: SEE_DRAFT }));
    const { assistant } = await turnWith(tool, asks(PROPOSE), says('He dejado el borrador.'));
    expect(heard(assistant.state.thread.conversation)).toEqual(['{"written":true}']);
  });

  it('a text answer is heard as it is, and none as done', async () => {
    const said = await turnWith(proposeTool(() => pageReply({ answer: 'Written.' })), asks(PROPOSE), says('Hecho.'));
    expect(heard(said.assistant.state.thread.conversation)).toEqual(['Written.']);
    const silent = await turnWith(proposeTool(() => pageReply({ receipt: REVIEWED })), asks(PROPOSE), says('Hecho.'));
    expect(heard(silent.assistant.state.thread.conversation)).toEqual(['Done.']);
  });

  it('leaves its receipt and its action under the answer of its turn', async () => {
    const tool = proposeTool(() => pageReply({ answer: 'Written.', receipt: REVIEWED, seeOnPage: SEE_DRAFT }));
    const { answer } = await turnWith(tool, asks(PROPOSE), says('He dejado el borrador.'));
    expect(answer.pageReceipts).toEqual([REVIEWED]);
    expect(answer.seeOnPage).toBe(SEE_DRAFT);
  });

  it('several calls leave their receipts in the order asked', async () => {
    const other: AssistantPageReceipt = { icon: 'ion:mail-outline', key: 'host.other' };
    const second: PendingCall = { ...PROPOSE, call_id: 'p2' };
    let n = 0;
    const tool = proposeTool(() => pageReply({ receipt: n++ === 0 ? REVIEWED : other }));
    const { answer } = await turnWith(tool, asks(PROPOSE, second), says('Hecho.'));
    expect(answer.pageReceipts).toEqual([REVIEWED, other]);
  });

  it('a plain answer leaves nothing under the answer', async () => {
    const { answer } = await turnWith(proposeTool(() => ({ receipt: REVIEWED })), asks(PROPOSE), says('Hecho.'));
    expect(answer.pageReceipts).toBeUndefined();
    expect(answer.seeOnPage).toBeUndefined();
  });

  it('a page closed meanwhile leaves nothing either', async () => {
    const page = openPage(proposeTool(() => pageReply({ receipt: REVIEWED, seeOnPage: SEE_DRAFT })));
    const { post } = hub(asks(PROPOSE), says('No pude.'));
    const assistant = assistantWith(async (body, options) => {
      await post(body, options);
      page.close();
    });
    await assistant.ask('escribe');
    const answer = assistant.state.thread.bubbles.at(-1)!;
    expect(answer.pageReceipts).toBeUndefined();
    expect(answer.seeOnPage).toBeUndefined();
  });

  it('leaves the file it hands under the answer, to download, and the model hears none of its content', async () => {
    const file = { filename: 'inventario-productos.csv', content_type: 'text/csv', content: btoa('Nombre;SKU\nCaña;BEB-01\n') };
    const tool = proposeTool(() => pageReply({ answer: { filename: file.filename, handed: 'Under your answer.' }, handed: file }));
    const { answer, assistant } = await turnWith(tool, asks(PROPOSE), says('Aquí tienes la carta.'));
    expect(answer.handed).toEqual([file]);
    expect(heard(assistant.state.thread.conversation)).toEqual(['{"filename":"inventario-productos.csv","handed":"Under your answer."}']);
  });

  it('is kept with the conversation of the tab', async () => {
    const storage = memoryStorage();
    openPage(proposeTool(() => pageReply({ receipt: REVIEWED, seeOnPage: SEE_DRAFT })));
    const { post } = hub(asks(PROPOSE), says('Hecho.'));
    await assistantWith(post, storage).ask('escribe');
    const kept = loadThread(storage, 'u1').bubbles.at(-1);
    expect(kept).toMatchObject({ pageReceipts: [REVIEWED], seeOnPage: SEE_DRAFT });
  });
});

const CREATED: RanOperation = { operation: 'customer.customer.create', kind: 'command', app: 'customer', app_name: 'Clientes', outcome: 'ok' };
const LISTED: RanOperation = { operation: 'chat.message.list', kind: 'query', app: 'chat', outcome: 'ok' };

describe('a page tool that ran an operation of the host (`ran`)', () => {
  it('leaves the receipt of a write, as one the host ran itself', async () => {
    const { answer } = await turnWith(proposeTool(() => pageReply({ answer: 'Created.', ran: CREATED })), asks(PROPOSE), says('He creado la ficha.'));
    expect(answer.executed).toEqual([{ name: 'customer.customer.create', app: 'customer', app_name: 'Clientes', outcome: 'ok' }]);
    expect(answer.notices).toEqual([]);
  });

  it('leaves no receipt of a read, which is no change either', async () => {
    const { answer } = await turnWith(proposeTool(() => pageReply({ answer: '[]', ran: LISTED })), asks(PROPOSE), says('He creado la ficha.'));
    expect(answer.executed).toEqual([]);
    expect(answer.notices).toEqual(['claimed_change']);
  });

  it('a write that did not go through is no change, and its receipt says why', async () => {
    const reason = { es: 'Ya existe.' };
    const tool = proposeTool(() => pageReply({ answer: 'Refused.', ran: { ...CREATED, outcome: 'error', reason } }));
    const { answer } = await turnWith(tool, asks(PROPOSE), says('He creado la ficha.'));
    expect(answer.executed).toMatchObject([{ outcome: 'error', reason }]);
    expect(answer.notices).toEqual(['claimed_change']);
  });

  it('the next calls know what the conversation read, after a reload too, and nothing of what failed', async () => {
    const seen: (readonly string[])[] = [];
    const answers = [LISTED, { ...LISTED, operation: 'demo.item.list', outcome: 'error' as const }, CREATED, LISTED];
    openPage(proposeTool((_args, _signal, call: PageCall) => {
      seen.push(call.read);
      return pageReply({ ran: answers.shift() });
    }));
    const calls = ['p1', 'p2', 'p3', 'p4'].map((call_id) => ({ ...PROPOSE, call_id }));
    const storage = memoryStorage();
    await assistantWith(hub(asks(...calls), says('Hecho.')).post, storage).ask('lee');
    expect(seen).toEqual([[], ['chat.message.list'], ['chat.message.list'], ['chat.message.list']]);
    const reloaded = assistantWith(hub(asks({ ...PROPOSE, call_id: 'p5' }), says('Hecho.')).post, storage);
    await reloaded.ask('otra vez');
    expect(seen.at(-1)).toEqual(['chat.message.list']);
    reloaded.newConversation();
    expect(reloaded.state.thread.read).toBeUndefined();
  });
});
