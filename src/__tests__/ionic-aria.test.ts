// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { ionicButtons, staleAriaStates } from './ionic-aria';

const buttons = ionicButtons();

describe('the Ionic buttons, read from Ionic itself', () => {
  it('ion-button hands its ARIA over once and follows its name, aria-checked and aria-pressed', () => {
    expect(buttons.get('ion-button')).toEqual(['aria-checked', 'aria-label', 'aria-pressed']);
  });

  it('the back, menu and floating buttons hand it over once and follow nothing', () => {
    expect(['ion-back-button', 'ion-menu-button', 'ion-fab-button'].map((tag) => buttons.get(tag))).toEqual([[], [], []]);
  });
});

describe('staleAriaStates', () => {
  it('finds a bound state on an Ionic button, written either way', () => {
    const source = [
      '<ion-button :aria-expanded="String(open)" :aria-label="name">⋮</ion-button>',
      '<IonButton v-bind:aria-current="here ? \'page\' : undefined" />',
      '<ion-menu-button\n  :aria-disabled="busy ? \'true\' : undefined"\n/>',
    ].join('\n');
    expect(staleAriaStates(source, buttons)).toEqual([
      'ion-button :aria-expanded',
      'IonButton :aria-current',
      'ion-menu-button :aria-disabled',
    ]);
  });

  it('leaves what Ionic follows, a fixed attribute, a name and what is not an Ionic button', () => {
    const source = [
      '<ion-button :aria-pressed="on" :aria-checked="on" :aria-label="name" aria-haspopup="true">x</ion-button>',
      '<ion-button v-native-aria="{ \'aria-expanded\': String(open) }">x</ion-button>',
      '<button :aria-expanded="String(open)">x</button>',
      '<ion-item :aria-current="here ? \'page\' : undefined">x</ion-item>',
      '<ion-buttons :aria-hidden="hidden">x</ion-buttons>',
    ].join('\n');
    expect(staleAriaStates(source, buttons)).toEqual([]);
  });
});
