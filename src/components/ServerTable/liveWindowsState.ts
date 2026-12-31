// What the live windows of one list say together: reconnecting, failed or loading if any of them is (in that order),
// else live; pending while any of them has no answer for its params yet; and the first error any of them has.
import { computed, type ComputedRef, type Ref } from 'vue';

import type { ApiError } from '../../sdk/errors';
import type { LiveStatus, UseLive } from '../../sdk/use-live';

type LiveWindow = Pick<UseLive<unknown>, 'status' | 'pending' | 'error'>;

export function liveWindowsState(all: Ref<readonly LiveWindow[]>): {
  status: ComputedRef<LiveStatus>;
  pending: ComputedRef<boolean>;
  error: ComputedRef<ApiError | null>;
} {
  const status = computed<LiveStatus>(() => {
    const states = all.value.map((live) => live.status.value);
    if (states.includes('reconnecting')) return 'reconnecting';
    if (states.includes('error')) return 'error';
    if (states.includes('loading')) return 'loading';
    return 'live';
  });
  const pending = computed(() => all.value.some((live) => live.pending.value));
  const error = computed(() => all.value.map((live) => live.error.value).find((e): e is ApiError => !!e) ?? null);
  return { status, pending, error };
}
