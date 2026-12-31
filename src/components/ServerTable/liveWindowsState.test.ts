import type { ApiError } from '../../sdk/errors';
import type { LiveStatus } from '../../sdk/use-live';
import { describe, expect, it } from 'vitest';
import { computed, ref, shallowRef } from 'vue';

import { liveWindowsState } from './liveWindowsState';

const liveWindow = (status: LiveStatus, error: ApiError | null = null, pending = status === 'loading') => ({
  status: ref(status),
  error: ref(error),
  pending: ref(pending),
});
const failure = (code: string) => ({ code, message: code, status: 500 }) as ApiError;

describe('liveWindowsState', () => {
  it('says reconnecting, then failed, then loading if any window is, and live when all are', () => {
    const windows = shallowRef([liveWindow('live'), liveWindow('live')]);
    const { status } = liveWindowsState(computed(() => windows.value));
    expect(status.value).toBe('live');
    windows.value = [liveWindow('live'), liveWindow('loading')];
    expect(status.value).toBe('loading');
    windows.value = [liveWindow('loading'), liveWindow('error')];
    expect(status.value).toBe('error');
    windows.value = [liveWindow('error'), liveWindow('reconnecting')];
    expect(status.value).toBe('reconnecting');
  });

  it('is pending while any window has no answer for its params yet, whatever the stream says', () => {
    const windows = shallowRef([liveWindow('live'), liveWindow('live')]);
    const { pending } = liveWindowsState(computed(() => windows.value));
    expect(pending.value).toBe(false);
    windows.value = [liveWindow('live'), liveWindow('reconnecting', null, true)];
    expect(pending.value).toBe(true);
    windows.value = [liveWindow('reconnecting', null, false), liveWindow('reconnecting', null, false)];
    expect(pending.value).toBe(false);
  });

  it('gives the first error of the windows, or none', () => {
    const windows = shallowRef([liveWindow('live')]);
    const { error } = liveWindowsState(computed(() => windows.value));
    expect(error.value).toBeNull();
    windows.value = [liveWindow('live'), liveWindow('error', failure('first')), liveWindow('error', failure('second'))];
    expect(error.value?.code).toBe('first');
  });
});
