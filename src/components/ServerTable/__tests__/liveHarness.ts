// A component that follows a live list as a screen does, mounted with the SDK's live client on fake timers and network:
// the params of every subscription to a list read, a result pushed to one of them and the stream reopened after a change.
import { mount } from '@vue/test-utils';
import { defineComponent, type VNode } from 'vue';

import { BYE, createTestClient, errorFrame, flush, resultFrame } from '../../../sdk/__tests__/live-harness';
import { LIVE_CLIENT_KEY } from '../../../sdk/live-client';
import type { OpName } from '../../../sdk/operations';
import { createShellI18n } from '../../../shell/i18n';

export { BYE, errorFrame, flush };

type Params = Record<string, unknown>;

/** A page of a list, as the server answers it. */
export function page<T>(rows: T[], total = rows.length, limit = 50, offset = 0) {
  return { rows, total, limit, offset };
}

export async function mountFollowing<T>(follow: () => T, paint: (list: T) => VNode) {
  const harness = createTestClient();
  const exposed: { list?: T } = {};
  const Host = defineComponent({
    setup() {
      exposed.list = follow();
      return () => paint(exposed.list!);
    },
  });
  const wrapper = mount(Host, {
    global: { plugins: [createShellI18n({ locale: 'en' })], provide: { [LIVE_CLIENT_KEY as symbol]: harness.client } },
  });
  await harness.goLive();

  /** The params of every live subscription to `op`. */
  const params = (op: OpName): Params[] => harness.client.stream.subscriptions(op).map((s) => s.params as Params);

  /** The id of the subscription to `op` whose params hold `match` (the first one without it). */
  function subId(op: OpName, match: Params = {}): string {
    const sub = harness.client.stream.subscriptions(op).find((s) => Object.entries(match).every(([k, v]) => (s.params as Params)[k] === v));
    if (!sub) throw new Error(`no live subscription for ${op} with ${JSON.stringify(match)}`);
    return sub.id;
  }

  /** Pushes a result for the subscription to `op` (matching `match`) on the newest stream. */
  async function result(op: OpName, data: unknown, match: Params = {}): Promise<void> {
    harness.net.lastStream().push(resultFrame(subId(op, match), data, 1));
    await flush();
  }

  /** The SDK reopens the stream 150 ms after the subscriptions change: results come on the new one. */
  const reopen = (): Promise<void> => harness.clock.advance(150);

  return { ...harness, wrapper, list: exposed.list!, params, subId, result, reopen };
}
