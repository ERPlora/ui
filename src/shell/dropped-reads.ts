import { inject, watch } from 'vue';

import { LIVE_CLIENT_KEY } from '../sdk/live-client';
import { useSession } from './session';

/**
 * Asks again for the live reads the server let go (a permission withdrawn, an app turned off) each time the session is
 * read again, for it may say that the person has the permission back or that the app is on: a screen or a window left
 * open on the refusal gets its data without a reload. Nothing let go, nothing asked. Call it in the setup of the shell;
 * one mounted without a live client follows no read.
 */
export function askDroppedReadsWithTheSession(): void {
  const client = inject(LIVE_CLIENT_KEY, null);
  if (!client) return;
  watch(useSession().me, () => client.stream.askDropped());
}
