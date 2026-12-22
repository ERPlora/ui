import { describe, expect, it } from 'vitest';

import { bareIonIcons, unnamedButtons, unnamedIcons, untitledIconButtons } from './a11y';

function dom(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

const tags = (els: Element[]): string[] => els.map((el) => el.getAttribute('data-id') ?? el.tagName.toLowerCase());

describe('unnamedIcons', () => {
  it('reports an ion-icon that assistive tech reaches without a name', () => {
    const root = dom(`
      <ion-icon data-id="bare"></ion-icon>
      <ion-icon data-id="hidden" aria-hidden="true"></ion-icon>
      <ion-icon data-id="named" aria-label="Overdue" role="img"></ion-icon>
      <ion-icon data-id="labelled-by" aria-labelledby="x"></ion-icon>
      <ion-icon data-id="empty-name" aria-label=" "></ion-icon>
      <ion-button aria-label="Delete"><ion-icon data-id="in-named-button" slot="icon-only"></ion-icon></ion-button>`);
    expect(tags(unnamedIcons(root))).toEqual(['bare', 'empty-name', 'in-named-button']);
  });

  it('skips what an ancestor hides (aria-hidden, inert)', () => {
    const root = dom(`
      <div aria-hidden="true"><ion-icon data-id="a"></ion-icon></div>
      <ion-button inert><ion-icon data-id="b"></ion-icon></ion-button>
      <ion-icon data-id="c" aria-hidden="false"></ion-icon>`);
    expect(tags(unnamedIcons(root))).toEqual(['c']);
  });
});

describe('unnamedButtons', () => {
  it('reports a button whose only content is a hidden icon and that has no aria-label', () => {
    const root = dom(`
      <ion-button data-id="icon-only"><ion-icon aria-hidden="true"></ion-icon></ion-button>
      <button data-id="native-icon-only" type="button"><ion-icon aria-hidden="true"></ion-icon></button>
      <ion-segment-button data-id="segment"><ion-icon aria-hidden="true"></ion-icon></ion-segment-button>
      <span data-id="role" role="button"></span>
      <ion-button data-id="text"><ion-icon aria-hidden="true"></ion-icon>Save</ion-button>
      <ion-button data-id="labelled" aria-label="Next page"><ion-icon aria-hidden="true"></ion-icon></ion-button>
      <button data-id="by" aria-labelledby="t" type="button"></button>
      <button data-id="titled" title="Close" type="button"></button>`);
    expect(tags(unnamedButtons(root))).toEqual(['icon-only', 'native-icon-only', 'segment', 'role']);
  });

  it('reads the name Ionic moved into its shadow root (ion-button hands aria-label to its native button)', () => {
    const root = dom(`<ion-button data-id="hydrated"><ion-icon aria-hidden="true"></ion-icon></ion-button>
      <ion-button data-id="hydrated-unnamed"><ion-icon aria-hidden="true"></ion-icon></ion-button>`);
    const [named, unnamed] = root.querySelectorAll('ion-button');
    named.attachShadow({ mode: 'open' }).innerHTML = '<button class="button-native" aria-label="Previous page"><slot></slot></button>';
    unnamed.attachShadow({ mode: 'open' }).innerHTML = '<button class="button-native"><slot></slot></button>';
    expect(tags(unnamedButtons(root))).toEqual(['hydrated-unnamed']);
  });

  it('does not count hidden text as a name, and skips hidden buttons', () => {
    const root = dom(`
      <button data-id="hidden-text" type="button"><span aria-hidden="true">×</span></button>
      <ion-button data-id="gap" aria-hidden="true"><ion-icon></ion-icon></ion-button>
      <div inert><button data-id="inert" type="button"></button></div>`);
    expect(tags(unnamedButtons(root))).toEqual(['hidden-text']);
  });
});

describe('bareIonIcons (the static twin, for a whole tree of templates)', () => {
  it('returns every <ion-icon> tag with neither aria-hidden nor a name, multi-line or not', () => {
    const source = `
      <template>
        <ion-icon :icon="icon(ICONS.add)" slot="start" />
        <ion-icon
          slot="icon-only"
          :icon="icon(action.icon)"
        />
        <ion-icon :icon="x" aria-hidden="true" />
        <ion-icon :icon="x" :aria-hidden="hide" />
        <ion-icon name="warning" aria-label="Overdue" />
        <ion-icon name="warning" :aria-label="t('overdue')" />
        <ion-icon :name="paint.name" v-bind="a11y" />
        <IonIcon :icon="y" @click="() => a > b" />
      </template>`;
    expect(bareIonIcons(source).map((tag) => tag.replace(/\s+/g, ' '))).toEqual([
      '<ion-icon :icon="icon(ICONS.add)" slot="start" />',
      '<ion-icon slot="icon-only" :icon="icon(action.icon)" />',
      '<IonIcon :icon="y" @click="() => a > b" />',
    ]);
  });

  it('ignores the words in comments and strings that are not tags', () => {
    expect(bareIonIcons('// an ion-icon is role="img"; <ion-icons> is not one')).toEqual([]);
  });
});

describe('untitledIconButtons (a button that is only its icon, in a template)', () => {
  const found = (source: string) => untitledIconButtons(source).map((tag) => tag.replace(/\s+/g, ' '));

  it('returns what paints no text and lacks its name or its title, native or of Ionic', () => {
    expect(
      found(`
        <ion-button :aria-label="t('close')" @click="() => a > b"><HubIcon slot="icon-only" name="ion:close" /></ion-button>
        <ion-button :title="t('close')"><HubIcon slot="icon-only" name="ion:close" /></ion-button>
        <ion-button :aria-label="t('close')" title=""><HubIcon name="ion:close" /></ion-button>
        <ion-button :aria-label="more"><HubIcon slot="end" :name="count > 1 ? 'copy' : 'one'" /></ion-button>
        <button type="button" aria-label="Menu"><span aria-hidden="true"></span></button>
        <button type="button" aria-label="Close"><span aria-hidden="true">×</span></button>
        <ion-segment-button value="dark" :aria-label="t('dark')"><HubIcon name="moon" /></ion-segment-button>
        <a href="/x" aria-label="X"><svg viewBox="0 0 1 1"></svg></a>
        <RouterLink to="/x" aria-label="X"><HubIcon name="x" /></RouterLink>
        <IonFabButton aria-label="Add"><IonIcon :icon="add" /></IonFabButton>`),
    ).toEqual([
      `<ion-button :aria-label="t('close')" @click="() => a > b">`,
      `<ion-button :title="t('close')">`,
      `<ion-button :aria-label="t('close')" title="">`,
      '<ion-button :aria-label="more">',
      '<button type="button" aria-label="Menu">',
      '<button type="button" aria-label="Close">',
      `<ion-segment-button value="dark" :aria-label="t('dark')">`,
      '<a href="/x" aria-label="X">',
      '<RouterLink to="/x" aria-label="X">',
      '<IonFabButton aria-label="Add">',
    ]);
  });

  it('returns the menu and back buttons Ionic paints as an icon', () => {
    expect(
      found(`
        <ion-menu-button :aria-label="t('menu')" />
        <ion-back-button text="" :aria-label="t('back')"></ion-back-button>
        <IonBackButton :text="t('back')" />
        <ion-menu-button :aria-label="t('menu')" :title="t('menu')" />`),
    ).toEqual([`<ion-menu-button :aria-label="t('menu')" />`, `<ion-back-button text="" :aria-label="t('back')">`]);
  });

  it('takes the name a button gets through v-native-aria, which keeps it up to date on the button Ionic draws inside', () => {
    expect(
      found(`
        <ion-back-button v-native-aria="{ 'aria-label': t('back') }" :title="t('back')" />
        <ion-fab-button v-native-aria="{ 'aria-label': label, 'aria-expanded': String(open) }" :title="label"><HubIcon name="cart" /></ion-fab-button>
        <ion-menu-button v-native-aria="{ 'aria-expanded': String(open) }" :title="t('menu')" />`),
    ).toEqual([`<ion-menu-button v-native-aria="{ 'aria-expanded': String(open) }" :title="t('menu')" />`]);
  });

  it('returns one with a datum beside an icon of the `icon-only` slot, or named by a text nobody sees', () => {
    expect(
      found(`
        <ion-button class="filters" :aria-label="name"><ion-icon slot="icon-only" /><span>{{ count }}</span></ion-button>
        <ion-button class="bell"><span class="name">{{ name }}</span><HubIcon slot="icon-only" name="bell" /></ion-button>
        <ion-button :title="name"><span class="name">{{ name }}</span><HubIcon slot="icon-only" name="bell" /></ion-button>`),
    ).toEqual(['<ion-button class="filters" :aria-label="name">', '<ion-button class="bell">']);
  });

  it('passes what paints its text, what carries both, and what is no button', () => {
    expect(
      found(`
        <!-- <button><svg /></button> -->
        <ion-button><HubIcon slot="start" name="add" /> {{ t('add') }}</ion-button>
        <ion-button><HubIcon slot="start" name="add" /><slot /></ion-button>
        <button type="button" v-text="label" />
        <button type="button" aria-label="Close" title="Close"><svg></svg></button>
        <ion-button v-bind="$attrs"><HubIcon slot="icon-only" name="add" /></ion-button>
        <a href="/photo"><img alt="A photo" src="/photo.png"></a>
        <a href="/"><svg></svg> Home</a>
        <article><svg></svg></article><ion-buttons><HubIcon name="x" /></ion-buttons>`),
    ).toEqual([]);
  });
});
