/** Stand-in for Ionic's `ion-searchbar`: a scoped component whose inner input and clear button carry
 *  constant names, reachable once the async `getInputElement()` resolves. */
export class FakeIonSearchbar extends HTMLElement {
  private input?: HTMLInputElement;
  connectedCallback(): void {
    if (this.input) return;
    this.input = document.createElement('input');
    this.input.setAttribute('aria-label', 'search text');
    const clear = document.createElement('button');
    clear.className = 'searchbar-clear-button';
    clear.setAttribute('aria-label', 'reset');
    this.append(this.input, clear);
  }
  async getInputElement(): Promise<HTMLInputElement> {
    if (!this.input) throw new Error('not rendered');
    return this.input;
  }
}
