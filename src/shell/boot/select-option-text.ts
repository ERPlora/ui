// Ionic paints the text of a select's chosen option when the select renders, and renders it again only when options
// are added or removed. An option whose text changes in place, as every translated option does when the language
// changes on the fly, left the select saying the old text until the page was reloaded. Here a change of text inside
// a select makes it read its options again, through the same path Ionic takes when its options change.

/** Repaints a select's chosen text when a text inside it changes on `target`; the returned function stops. */
export function repaintSelectsWhenOptionTextChanges(target: Document): () => void {
  const observer = new MutationObserver((records) => {
    const selects = new Set<Element>();
    for (const { target: text } of records) {
      const select = text.parentElement?.closest('ion-select');
      if (select) selects.add(select);
    }
    selects.forEach(readOptionsAgain);
  });
  observer.observe(target, { characterData: true, subtree: true });
  return () => observer.disconnect();
}

/** Ionic reads a select's options again, its chosen text included, when its children change: a marker put in and taken
 *  out at once is such a change, and leaves the children as they were. */
function readOptionsAgain(select: Element): void {
  const marker = select.ownerDocument.createComment('');
  select.append(marker);
  marker.remove();
}
