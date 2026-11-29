// Inside the installed app, on a device set up to print, keeps the hub's `/ws/print` open (`print-channel.ts`) and
// turns every job into paper with the app's commands (`device-printer.ts`). It follows the printers of the device's
// registration: it says hello again when they change and closes the channel when there are none. Back in front after
// a while away, a channel that lost its connection connects again at once instead of waiting its next try (up to
// 30 s). A browser opens nothing: there is no printer it could reach, and a device that took jobs it cannot print
// would burn their five hand-outs. Refusals and failed prints only go to the log: this runs unattended, and the queue
// shows the rest.
import { onBeforeUnmount, type Ref, watch } from 'vue';

import { useLiveClient } from '../sdk/live-client';
import { type NativeBridge, nativeBridge } from './native-bridge';
import { createDevicePrinter } from './device-printer';
import {
  createPrintChannel,
  type PrintChannel,
  type PrintChannelEvent,
  type PrintSocket,
} from '../sdk/print-channel';
import type { PrintJob } from '../sdk/print-job';

/** Enough of `window.location` to name the channel. */
export interface PageLocation {
  protocol: string;
  host: string;
}

/** `/ws/print` on the page's own host and scheme: a hub on https refuses a `ws://` socket as mixed content. */
export function printChannelUrl(location: PageLocation): string {
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/print`;
}

/** The socket the host opens; the browser's `WebSocket` fits it, and its `readyState` says whether it is still open. */
export interface HostSocket extends PrintSocket {
  readonly readyState: number;
}

/** `WebSocket.OPEN`. */
const OPEN = 1;

export interface PrintHostDeps {
  bridge: Pick<NativeBridge, 'invoke'>;
  /** The device's own id (`X-Device-Id`). */
  deviceId: string;
  url: string;
  openSocket?: (url: string) => HostSocket;
  onDrawerFailed?: (job: PrintJob, error: unknown) => void;
}

export interface PrintHost {
  /** The printers of the device's registration; `null`, `undefined` or none = it prints nothing here. */
  update(printers: readonly string[] | null | undefined): void;
  /** The page is in front again: a channel that is not connected connects now, its wait skipped. */
  resume(): void;
  stop(): void;
}

function log(event: PrintChannelEvent): void {
  if (event.kind === 'refused') console.warn('[print-host]', 'refused', event.code, event.message);
  else if (event.kind === 'print_failed') console.warn('[print-host]', 'print failed', event.jobId, event.message);
  else if (event.kind === 'stopped') console.warn('[print-host]', 'stopped', event.code);
}

export function createPrintHost(deps: PrintHostDeps): PrintHost {
  const print = createDevicePrinter({ invoke: deps.bridge.invoke, onDrawerFailed: deps.onDrawerFailed });
  const openSocket = deps.openSocket ?? ((url: string) => new WebSocket(url) as unknown as HostSocket);
  let channel: PrintChannel | null = null;
  let socket: HostSocket | null = null;
  let current = '';

  function stop(): void {
    channel?.stop();
    channel = null;
    current = '';
  }

  return {
    update(printers) {
      const ids = [...new Set(printers ?? [])].sort();
      const key = ids.join(',');
      // A channel the hub refused for good (suspended, printing off…) is let go: the next update opens another, even
      // for the same printers, and nothing reopens it on its own.
      if (key === current && channel?.running()) return;
      stop();
      if (ids.length === 0) return;
      current = key;
      channel = createPrintChannel({
        url: deps.url,
        deviceId: deps.deviceId,
        printers: ids,
        print,
        openSocket: (url) => (socket = openSocket(url)),
        onEvent: log,
      });
      channel.start();
    },
    resume() {
      if (!channel?.running() || socket?.readyState === OPEN) return;
      // Starting again skips the wait and claims every function once the hub says ready; what it printed and the hub
      // had not acknowledged is still confirmed first.
      channel.stop();
      channel.start();
    },
    stop,
  };
}

export interface UsePrintHostOptions {
  /** The drawer did not open (the person at the till expects it to): the project tells them. */
  onDrawerFailed?: (job: PrintJob, error: unknown) => void;
}

/**
 * Keeps this device printing for the hub while the component lives, following `printers` (the printers of its
 * registration, `null` when it is not set up here). Only inside the installed app.
 */
export function usePrintHost(printers: Ref<readonly string[] | null | undefined>, options: UsePrintHostOptions = {}): void {
  const bridge = nativeBridge();
  if (!bridge) return;
  const host = createPrintHost({
    bridge,
    deviceId: useLiveClient().deviceId,
    url: printChannelUrl(window.location),
    onDrawerFailed: options.onDrawerFailed,
  });
  const backInFront = () => {
    if (document.visibilityState === 'visible') host.resume();
  };
  document.addEventListener('visibilitychange', backInFront);
  watch(printers, (next) => host.update(next), { immediate: true });
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', backInFront);
    host.stop();
  });
}
