// A button that sends a command and stays on while it goes («Remove» of a person of a service) took both taps of a
// tablet's double tap: the command went out twice and the second answer said in red that the person was no longer
// there. Whatever its page does with the button, a tap that sends a command through the API client started an action,
// and its quick repeat on the same button is the same tap. A read leaves the button taking every tap, and so does a
// control tapped again on purpose (`data-counts-taps`, a till tile that adds a line with each tap).
import { describe, expect, it } from 'vitest';

import { DOUBLE_TAP_MS } from '../../components/DataTable/useDoubleTapShield';
import { createApiClient } from '../../sdk/api-client';
import type { LiveClient } from '../../sdk/live-client';
import type { OperationRoutes } from '../../sdk/operations';
import { useCommand } from '../../sdk/use-command';
import { guardedPage, settle, tap } from './__tests__/guarded-page';

guardedPage();

const ROUTES: OperationRoutes = {
  'test.item.list': { method: 'get', path: '/api/test/items' },
  'test.item.add_line': { method: 'post', path: '/api/test/items/{id}/lines' },
  'test.item.delete': { method: 'delete', path: '/api/test/items/{id}' },
};

/** An API client whose server answers at once: the requests it sent, as `METHOD path`. */
function server() {
  const sent: string[] = [];
  const api = createApiClient({
    fetchImpl: async (url, init) => {
      sent.push(`${init.method} ${url}`);
      return init.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ id: 'l1', text: 'x' });
    },
    headers: { apiHeaders: () => ({}) },
    apiBase: '/api',
    routes: ROUTES,
  });
  return { api, sent };
}

/** A button that never turns itself off and runs `onTap` on each tap. */
function button(onTap: () => void, { tag = 'ion-button', counted = false } = {}): HTMLElement {
  const host = document.createElement(tag);
  if (counted) host.setAttribute('data-counts-taps', '');
  host.append(Object.assign(document.createElement('span'), { textContent: 'Remove' }));
  document.body.append(host);
  host.addEventListener('click', onTap);
  return host;
}

/** A double tap 0.15 s apart, its second tap attended once the first one's command came back, then a tap of its own:
 *  how many requests `sent` counts after each. */
async function doubleTapThenTapAgain(host: HTMLElement, sent: () => number): Promise<{ afterDoubleTap: number; afterLaterTap: number }> {
  tap(host, 1000);
  await settle();
  tap(host, 1150);
  await settle();
  const afterDoubleTap = sent();
  tap(host, 1000 + DOUBLE_TAP_MS);
  await settle();
  return { afterDoubleTap, afterLaterTap: sent() };
}

describe('a double tap on a button whose tap sends a command, its button left on', () => {
  it.each(['ion-button', 'button'])('an %s sends it once; a tap after a double tap sends it again', async (tag) => {
    const { api, sent } = server();
    const remove = button(() => void api.call('test.item.delete', { id: 'a1' }), { tag });

    expect(await doubleTapThenTapAgain(remove, () => sent.length)).toEqual({ afterDoubleTap: 1, afterLaterTap: 2 });
    expect(sent).toEqual(['DELETE /api/test/items/a1', 'DELETE /api/test/items/a1']);
  });

  it('through useCommand, as a page runs it, it goes once', async () => {
    const { api, sent } = server();
    const optimistic = { settle: () => undefined, rollback: () => undefined };
    const remove = useCommand('test.item.delete', { client: { api, optimistic } as unknown as LiveClient });
    const host = button(() => void remove.run({ id: 'a1' }));

    expect(await doubleTapThenTapAgain(host, () => sent.length)).toEqual({ afterDoubleTap: 1, afterLaterTap: 2 });
  });

  it('the repeat that arrives while the command is still on its way is the same tap', async () => {
    const sent: string[] = [];
    const api = createApiClient({
      fetchImpl: (url, init) => {
        sent.push(`${init.method} ${url}`);
        return new Promise<Response>(() => undefined);
      },
      headers: { apiHeaders: () => ({}) },
      apiBase: '/api',
      routes: ROUTES,
    });
    const remove = button(() => void api.call('test.item.delete', { id: 'a1' }));

    tap(remove, 1000);
    tap(remove, 1150);
    await settle();
    expect(sent).toHaveLength(1);
  });
});

describe('a quick repeat that still reaches the button', () => {
  it('a button whose tap only reads (the next page) takes every tap', async () => {
    const { api, sent } = server();
    const next = button(() => void api.call('test.item.list', { limit: 10 }));

    expect(await doubleTapThenTapAgain(next, () => sent.length)).toEqual({ afterDoubleTap: 2, afterLaterTap: 3 });
  });

  it('a till tile that adds a line with each tap, marked as tapped again on purpose, sends both', async () => {
    const { api, sent } = server();
    const tile = button(() => void api.call('test.item.add_line', { id: 'o1', text: 'Coffee', client_line_id: crypto.randomUUID() }), {
      counted: true,
    });

    expect(await doubleTapThenTapAgain(tile, () => sent.length)).toEqual({ afterDoubleTap: 2, afterLaterTap: 3 });
  });

  it('so does a control inside what is marked as tapped again on purpose', async () => {
    const { api, sent } = server();
    const tiles = document.createElement('div');
    tiles.setAttribute('data-counts-taps', '');
    document.body.append(tiles);
    const tile = button(() => void api.call('test.item.add_line', { id: 'o1', text: 'Tea', client_line_id: crypto.randomUUID() }));
    tiles.append(tile);

    expect(await doubleTapThenTapAgain(tile, () => sent.length)).toEqual({ afterDoubleTap: 2, afterLaterTap: 3 });
  });
});
