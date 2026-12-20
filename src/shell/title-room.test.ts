import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { titleCut, useCrowdedTitle } from './title-room';

// happy-dom lays nothing out: the bar's width and whether its title runs past its two lines are what each test says.
let barPx = 800;
let titleCutNow = true;
let observers: Array<() => void> = [];

class Observer {
  constructor(private readonly callback: () => void) {
    observers.push(() => this.callback());
  }
  observe(): void {}
  disconnect(): void {}
}

const resized = async (px: number): Promise<void> => {
  barPx = px;
  observers.forEach((report) => report());
  await nextTick();
  await nextTick();
};

beforeEach(() => {
  barPx = 800;
  titleCutNow = true;
  observers = [];
  vi.stubGlobal('ResizeObserver', Observer);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.localName === 'ion-toolbar' ? barPx : 92;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(41);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => (titleCutNow ? 61 : 41));
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(92);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A bar with a title and, at its end, the view's actions: `text` of them with a label, `icons` with an icon only. */
function barWith(text: number, icons = 0) {
  const title = ref('ZZA10-Terraza cubierta');
  const Bar = defineComponent(() => {
    const span = ref<HTMLElement | null>(null);
    const crowded = useCrowdedTitle(span, () => title.value, () => text + icons);
    const action = (index: number) =>
      index < text ? h('ion-button', { key: index }, 'Edit') : h('ion-button', { key: index }, [h('span', { slot: 'icon-only' })]);
    return () =>
      h('ion-toolbar', [
        h('span', { ref: span, class: 'topbar-title' }, title.value),
        h('ion-buttons', { slot: 'end', 'data-crowded': String(crowded.value) }, Array.from({ length: text + icons }, (_, index) => action(index))),
      ]);
  });
  const wrapper = mount(Bar);
  const crowded = () => wrapper.get('ion-buttons').attributes('data-crowded') === 'true';
  return { wrapper, title, crowded };
}

describe('titleCut: the bar’s title runs past its two lines or a word past its room', () => {
  it('says so by what its box can show', () => {
    const box = document.createElement('span');
    expect(titleCut(box)).toBe(true);
    titleCutNow = false;
    expect(titleCut(box)).toBe(false);
  });
});

describe('useCrowdedTitle: the view’s actions fold into «⋮» when they leave the title cut, at any width', () => {
  // Tariffs › a tariff on a tablet held upright (800 px): «Edit», «Make general» and «Deactivate» left the title
  // «ZZA1…» over «Terra…».
  it('folds them when the title is cut beside them', async () => {
    const { crowded } = barWith(3);
    await resized(800);
    expect(crowded()).toBe(true);
  });

  it('leaves them in the bar while the title reads whole', async () => {
    titleCutNow = false;
    const { crowded } = barWith(3);
    await resized(800);
    expect(crowded()).toBe(false);
  });

  it('leaves one action with only its icon in the bar: «⋮» would take the same room', async () => {
    const icon = barWith(0, 1);
    await resized(800);
    expect(icon.crowded()).toBe(false);
    const one = barWith(1);
    await resized(800);
    expect(one.crowded(), 'one with its label frees room').toBe(true);
    const two = barWith(0, 2);
    await resized(800);
    expect(two.crowded(), 'two icons fold into one «⋮»').toBe(true);
  });

  it('stays folded at the width it folded at, even though the title then reads whole', async () => {
    const { crowded } = barWith(3);
    await resized(800);
    titleCutNow = false;
    await resized(800);
    expect(crowded()).toBe(true);
  });

  it('tries the actions again once the bar grows wider than where they folded, and folds them back if still cut', async () => {
    const { crowded } = barWith(3);
    await resized(800);
    titleCutNow = false;
    await resized(1280);
    expect(crowded(), 'turned sideways, the title reads whole beside them').toBe(false);
    titleCutNow = true;
    await resized(1000);
    expect(crowded()).toBe(true);
  });

  it('tries them again for a new title', async () => {
    const { title, crowded } = barWith(3);
    await resized(800);
    titleCutNow = false;
    title.value = 'Bar';
    await nextTick();
    await nextTick();
    await nextTick();
    expect(crowded()).toBe(false);
  });

  it('changes nothing in a bar not laid out, as on a page hidden under the next one', async () => {
    const { crowded } = barWith(3);
    await resized(0);
    expect(crowded()).toBe(false);
  });
});
