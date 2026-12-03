// Ionic 8's `ion-searchbar` renders its inner <input> with a constant `aria-label="search text"`, so screen
// readers announce «search text» instead of the visible hint, and its clear button with a constant
// `aria-label="reset"`, in English whatever the person's language. Stencil only rewrites an attribute when
// its vdom value changes (never: they are constants), so setting them survives re-renders.
//
// It imports nothing: a page without Vue (the public web of erplora.com) names its search boxes with it.

type Searchbar = Element & { getInputElement?: () => Promise<HTMLInputElement> };

/** Names the input of an `ion-searchbar` with `name()` and its clear button with `clearName()`, both read when
 *  the input resolves (a later call may resolve first, and a stale value must not win). */
export function nameSearchbar(bar: Searchbar, name: () => string, clearName: () => string): void {
  void customElements
    .whenDefined('ion-searchbar')
    .then(() => bar.getInputElement?.())
    .then((input) => {
      nameElement(input, name());
      nameElement(bar.querySelector('button.searchbar-clear-button'), clearName(), ['aria-label', 'title']);
    })
    .catch((error: unknown) => {
      // A searchbar torn down while this was in flight has nothing left to name; one still on
      // screen keeps announcing «search text», and that is a defect to see.
      if (bar.isConnected) console.error('Could not name the search box.', error);
    });
}

function nameElement(element: Element | null | undefined, text: string, attributes = ['aria-label']): void {
  if (!element) return;
  for (const attribute of attributes.filter((name) => element.getAttribute(name) !== text)) element.setAttribute(attribute, text);
}
