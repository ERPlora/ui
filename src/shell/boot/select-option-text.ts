// Ionic paints a select's chosen option and names the button a screen reader hears when the select renders, and on its
// own reads neither again: it renders the chosen text again only when options are added or removed, and keeps the
// `aria-label` it took off the element as it loaded. A translated option or name changes in place when the language
// changes on the fly, and left the select saying, or being heard by, the old words until the page was reloaded. Here a
// change of either makes the select take it, through the same path Ionic takes when its options change.

type IonicSelect = HTMLElement & {
  inheritedAttributes?: Record<string, string>;
  componentOnReady?: () => Promise<unknown>;
};

/** Repaints a select's chosen text and its name when one of them changes on `target`; the returned function stops. */
export function repaintSelectsWhenTheirWordsChange(target: Document): () => void {
  const observer = new MutationObserver((records) => {
    const selects = new Set<Element>();
    for (const record of records) {
      if (record.type === 'attributes') {
        takeNewName(record.target as IonicSelect);
        continue;
      }
      const select = record.target.parentElement?.closest('ion-select');
      if (select) selects.add(select);
    }
    selects.forEach(readOptionsAgain);
  });
  observer.observe(target, { characterData: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
  return () => observer.disconnect();
}

/** A name given to a select once it has loaded goes where Ionic keeps the one it took as it loaded, off the element, as
 *  Ionic leaves it. One given before then is Ionic's to take. */
function takeNewName(select: IonicSelect): void {
  if (select.localName !== 'ion-select' || !select.hasAttribute('aria-label')) return;
  void customElements
    .whenDefined('ion-select')
    .then(() => select.componentOnReady?.())
    .then(() => {
      const name = select.getAttribute('aria-label');
      if (name === null) return;
      select.inheritedAttributes = { ...select.inheritedAttributes, 'aria-label': name };
      select.removeAttribute('aria-label');
      readOptionsAgain(select);
    });
}

/** Ionic reads a select's options again, its chosen text included, when its children change: a marker put in and taken
 *  out at once is such a change, and leaves the children as they were. */
function readOptionsAgain(select: Element): void {
  const marker = select.ownerDocument.createComment('');
  select.append(marker);
  marker.remove();
}
