import { expect, it } from 'vitest';

it('importing the boot module names the clear button of every text field in the language of the page', async () => {
  await import('./ionic-labels.boot');
  document.documentElement.lang = 'es';
  customElements.define(
    'ion-input',
    class extends HTMLElement {
      declare componentDidRender?: () => void;
      render(): void {
        this.innerHTML = '<button class="input-clear-icon" aria-label="reset"></button>';
        this.componentDidRender?.();
      }
    },
  );
  const input = document.createElement('ion-input') as unknown as HTMLElement & { render(): void };
  document.body.appendChild(input);
  input.render();
  expect(input.querySelector('button')?.getAttribute('aria-label')).toBe('Borrar');
});
