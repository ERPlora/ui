// @vitest-environment node
import { describe, expect, it } from 'vitest';

import * as testing from './index';
import { ionicButtons, staleIonicAria } from './ionicAria';

const buttons = ionicButtons();
const found = (source: string): string[] => staleIonicAria(source).map(({ line, tag, aria }) => `${line}: ${tag} :${aria}`);

describe('the Ionic buttons, read from Ionic itself', () => {
  it('ion-button hands its ARIA over once and follows its name, aria-checked and aria-pressed', () => {
    expect(buttons.get('ion-button')).toEqual({ hands: 'every', follows: ['aria-checked', 'aria-label', 'aria-pressed'] });
  });

  it('the back, menu and floating buttons hand it over once and follow nothing', () => {
    expect(['ion-back-button', 'ion-menu-button', 'ion-fab-button'].map((tag) => buttons.get(tag))).toEqual(
      Array(3).fill({ hands: 'every', follows: [] }),
    );
  });

  it('an item, a card, a segment button and a tab button hand over only their name, once, and follow nothing', () => {
    expect(['ion-item', 'ion-card', 'ion-segment-button', 'ion-tab-button'].map((tag) => buttons.get(tag))).toEqual(
      Array(4).fill({ hands: ['aria-label'], follows: [] }),
    );
  });

  it('is read once', () => {
    expect(ionicButtons()).toBe(buttons);
  });
});

describe('staleIonicAria', () => {
  it('finds a bound state on an Ionic button, written either way, at its line', () => {
    const source = [
      '<ion-button :aria-expanded="String(open)" :aria-label="name">⋮</ion-button>',
      '<IonButton v-bind:aria-current="here ? \'page\' : undefined" />',
      '<ion-menu-button\n  :aria-disabled="busy ? \'true\' : undefined"\n/>',
    ].join('\n');
    expect(found(source)).toEqual(['1: ion-button :aria-expanded', '2: IonButton :aria-current', '3: ion-menu-button :aria-disabled']);
  });

  it('finds a bound name on the back, menu and floating buttons, which keep the first one', () => {
    const source = [
      '<ion-back-button text="" :aria-label="t(\'back\')" />',
      '<ion-menu-button :auto-hide="false" :aria-label="t(\'menu\')" />',
      '<ion-fab-button aria-controls="drawer" :aria-label="label" :aria-haspopup="kind">',
    ].join('\n');
    expect(found(source)).toEqual([
      '1: ion-back-button :aria-label',
      '2: ion-menu-button :aria-label',
      '3: ion-fab-button :aria-label',
      '3: ion-fab-button :aria-haspopup',
    ]);
  });

  it('finds a bound name on an item, a card, a segment button and a tab button, which keep the first one', () => {
    const source = [
      '<ion-item button :aria-label="t(item.labelKey)" :aria-current="here ? \'page\' : undefined">x</ion-item>',
      '<IonCard button :aria-label="table.name">x</IonCard>',
      '<ion-segment-button value="day" :aria-label="t(\'day\')" />',
      '<ion-tab-button tab="home" :aria-label="t(\'home\')" />',
    ].join('\n');
    expect(found(source)).toEqual([
      '1: ion-item :aria-label',
      '2: IonCard :aria-label',
      '3: ion-segment-button :aria-label',
      '4: ion-tab-button :aria-label',
    ]);
  });

  it('leaves what Ionic follows, a fixed attribute, the directive and what is not an Ionic button', () => {
    const source = [
      '<ion-button :aria-pressed="on" :aria-checked="on" :aria-label="name" aria-haspopup="true">x</ion-button>',
      '<ion-button v-native-aria="{ \'aria-expanded\': String(open) }">x</ion-button>',
      '<ion-back-button v-native-aria="{ \'aria-label\': t(\'back\') }" :title="t(\'back\')" />',
      '<button :aria-expanded="String(open)">x</button>',
      '<ion-item :aria-current="here ? \'page\' : undefined">x</ion-item>',
      '<ion-buttons :aria-hidden="hidden">x</ion-buttons>',
    ].join('\n');
    expect(found(source)).toEqual([]);
  });

  it('is one of the helpers the apps import', () => {
    expect(testing.staleIonicAria).toBe(staleIonicAria);
    expect(testing.ionicButtons).toBe(ionicButtons);
  });
});
