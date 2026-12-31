// The browser may break a line after any hyphen, so a title read «Ajustar la propina de 20261231-» with «0005» alone on
// the line below, in a 420px dialog on a desktop. The number goes whole to the next line instead.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountModal, settle, unmountModals } from './__tests__/form-modal';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

afterEach(unmountModals);

const STYLE = /<style>([\s\S]*?)<\/style>/.exec(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'FormModal.vue'), 'utf8'))?.[1] ?? '';

const titleOf = async (title: string) => {
  const wrapper = mountModal({ title });
  await settle();
  return wrapper.get('ion-title.ep-form-modal__title > span');
};

describe('FormModal: a number in its title', () => {
  it('keeps a sale number joined by a hyphen in a piece of its own, and the title reads as it was given', async () => {
    const title = await titleOf('Ajustar la propina de 20261231-0005');
    expect(title.element.textContent).toBe('Ajustar la propina de 20261231-0005');
    expect(title.findAll('.ep-form-modal__whole').map((piece) => piece.text())).toEqual(['20261231-0005']);
  });

  it('leaves a title with no such number as plain words', async () => {
    const title = await titleOf('Invite to Bakery');
    expect(title.element.textContent).toBe('Invite to Bakery');
    expect(title.findAll('.ep-form-modal__whole')).toHaveLength(0);
  });

  it('draws that piece as one box as wide as the line at most: whole on the next line, broken only if wider than it', async () => {
    const win = new Window({ width: 1440, height: 900 });
    win.document.head.innerHTML = `<style>${STYLE}</style>`;
    win.document.body.innerHTML = '<ion-modal class="ep-form-modal"><span class="ep-form-modal__whole">20261231-0005</span></ion-modal>';
    const style = win.getComputedStyle(win.document.querySelector('.ep-form-modal__whole')!);
    const drawn = { display: style.display, maxWidth: style.maxWidth };
    await win.happyDOM.close();
    expect(drawn).toEqual({ display: 'inline-block', maxWidth: '100%' });
  });
});
