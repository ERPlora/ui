/** The page starts to unload, as the browser says it: whether it was told to ask the person first. */
export function askedOnUnload(): boolean {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}
