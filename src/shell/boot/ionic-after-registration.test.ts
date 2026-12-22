// The bundler may run Ionic before the shell: with a second entry that shares a chunk with the app, no import order in
// the shell's sources keeps its hooks ahead. The shell has to open without an error in the console all the same.
import { expect, it, vi } from 'vitest';

/** The mark each boot hook leaves on the prototype it patched. */
const patchedBy = (tag: string, hook: string): boolean =>
  Object.prototype.hasOwnProperty.call(customElements.get(tag)?.prototype, Symbol.for(`erplora.${hook}.patched`));

it('hooks the fields Ionic registered before the shell loaded, and says nothing in the console', async () => {
  const { IonInput, IonSelect, IonTextarea } = await import('@ionic/vue');
  expect([IonInput, IonSelect, IonTextarea].every(Boolean)).toBe(true);
  for (const tag of ['ion-input', 'ion-select', 'ion-textarea']) expect(customElements.get(tag), tag).toBeDefined();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});

  await import('../index');

  expect(error.mock.calls).toEqual([]);
  expect(patchedBy('ion-input', 'ionic-labels')).toBe(true);
  for (const hook of ['ionic-select-interface', 'ionic-select-text']) expect(patchedBy('ion-select', hook), hook).toBe(true);
  error.mockRestore();
});
