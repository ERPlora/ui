import { describe, expect, it } from 'vitest';

import { assistantWith, hub } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import { asks, heard, openPage, PROPOSE, proposeTool, says, turnWith } from './__tests__/page-tools';
import { loadThread } from './history';
import { type AssistantPageReceipt, pageReply } from './pageReply';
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

  it('is kept with the conversation of the tab', async () => {
    const storage = memoryStorage();
    openPage(proposeTool(() => pageReply({ receipt: REVIEWED, seeOnPage: SEE_DRAFT })));
    const { post } = hub(asks(PROPOSE), says('Hecho.'));
    await assistantWith(post, storage).ask('escribe');
    const kept = loadThread(storage, 'u1').bubbles.at(-1);
    expect(kept).toMatchObject({ pageReceipts: [REVIEWED], seeOnPage: SEE_DRAFT });
  });
});
