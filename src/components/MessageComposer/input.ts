// What the box of every chat does with the keyboard and with a file.

/** Whether the device is worked with a finger: its on-screen keyboard has no Shift+Enter. */
export function touchScreen(): boolean {
  return globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/** On a touch screen Enter is a new line and the send button sends, as the messaging apps do. */
export function enterSends(event: KeyboardEvent): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.isComposing && !touchScreen();
}

/** The bytes of `blob` in base64, without a `data:` prefix. */
export async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
