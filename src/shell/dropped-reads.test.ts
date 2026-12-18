// The stream lets go of a read whose permission was taken away or whose app was turned off, and the screen that follows
// it stays with the refusal. The session says when that changed: the shell then asks for those reads again, and only
// for them, with the screen still open.
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

import { createTestClient, flush } from '../sdk/__tests__/live-harness';
import { LIVE_CLIENT_KEY } from '../sdk/live-client';
import { me, mountApp, openApp, session } from './__tests__/app-shell';

beforeEach(openApp);

/** The shell with the live client of its tab, which follows a list that was let go and figures that were not. */
async function shellWithADroppedRead() {
  const t = createTestClient();
  const list = t.client.stream.subscribe('test.item.list', {}, () => {});
  t.client.stream.subscribe('test.item.stats', {}, () => {});
  mountApp(undefined, { provide: { [LIVE_CLIENT_KEY as symbol]: t.client } });
  const call = await t.goLive();
  call.push(`event: error\ndata: ${JSON.stringify({ id: list.id, error: { code: 'permission_denied', message: 'no' }, dropped: true })}\n\n`);
  await flush();
  return t;
}

const asked = (t: Awaited<ReturnType<typeof shellWithADroppedRead>>) => t.net.changes.map((change) => change.add.map((sub) => sub.op));

describe('the reads the stream let go, when the session changes', () => {
  it.each([
    { what: 'a permission is given back', change: { permissions: ['demo.view', 'demo.manage'] } },
    { what: 'an app is turned on', change: { apps: [{ label: 'Demo', state: 'on' as const }, { label: 'Other', state: 'on' as const }] } },
  ])('are asked for again, and only they, when $what', async ({ change }) => {
    const t = await shellWithADroppedRead();
    expect(asked(t)).toEqual([]);

    session.value = me(change);
    await flushPromises();

    expect(asked(t)).toEqual([['test.item.list']]);
    expect(t.net.streams).toHaveLength(1);
  });
});
