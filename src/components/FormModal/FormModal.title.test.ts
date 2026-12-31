// The browser may break a line after any hyphen, so a title read «Ajustar la propina de 20261231-» with «0005» alone on
// the line below, in a 420px dialog. The number goes whole to the next line instead (TitleText).
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountModal, settle, unmountModals } from './__tests__/form-modal';

vi.mock('@ionic/vue', async (importOriginal) => (await import('./__tests__/ionModalStub')).ionicVueWithModalStub(importOriginal));

afterEach(unmountModals);

const titleOf = async (title: string) => {
  const wrapper = mountModal({ title });
  await settle();
  return wrapper.get('ion-title.ep-form-modal__title > span');
};

describe('FormModal: a number in its title', () => {
  it('keeps a sale number joined by a hyphen in a piece of its own, and the title reads as it was given', async () => {
    const title = await titleOf('Ajustar la propina de 20261231-0005');
    expect(title.element.textContent).toBe('Ajustar la propina de 20261231-0005');
    expect(title.findAll('.ep-title-text__whole').map((piece) => piece.text())).toEqual(['20261231-0005']);
  });

  it('leaves a title with no such number as plain words', async () => {
    const title = await titleOf('Invite to Bakery');
    expect(title.element.textContent).toBe('Invite to Bakery');
    expect(title.findAll('.ep-title-text__whole')).toHaveLength(0);
  });
});
