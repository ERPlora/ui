import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { barOfWidth } from '../../shell/__tests__/bar-width';
import FloorSummary from './FloorSummary.vue';
import type { FloorStat } from './model';

const STATS: FloorStat[] = [
  { key: 'available', value: 2, label: 'Available' },
  { key: 'occupied', value: 2, label: 'Occupied' },
  { key: 'reserved', value: 1, label: 'Reserved' },
  { key: 'guests', value: 8, label: 'Guests' },
];

function summary(more: Record<string, unknown> = {}) {
  const wrapper = mount(FloorSummary, {
    props: { label: 'Zone summary', title: 'Dining room', subtitle: '2 of 6 tables occupied', color: 'secondary', stats: STATS, ...more },
  });
  return { wrapper, stat: (key: string) => wrapper.find(`[data-stat="${key}"]`) };
}

/** The summary on a page `width` px wide, in a window wide as a tablet's: the window never decides. */
async function onPage(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  barOfWidth(width);
  const props = { label: 'Zone summary', title: 'Dining room', subtitle: '2 of 6 tables occupied', stats: STATS };
  const wrapper = mount(defineComponent(() => () => h('div', { class: 'ion-page' }, [h(FloorSummary, props)])), { attachTo: document.body });
  await flushPromises();
  return wrapper;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('FloorSummary', () => {
  it('sums up the zone: its name in its colour, how many are occupied, and each figure with its icon', () => {
    const s = summary();
    expect(s.wrapper.element.tagName).toBe('SECTION');
    expect(s.wrapper.attributes('aria-label')).toBe('Zone summary');
    expect((s.wrapper.element as HTMLElement).style.getPropertyValue('--zone-color')).toBe('var(--ion-color-secondary)');
    expect(s.wrapper.find('h2').text()).toBe('Dining room');
    expect(s.wrapper.find('[data-part="occupied-of"]').text()).toBe('2 of 6 tables occupied');
    expect(STATS.map(({ key }) => s.stat(key).text())).toEqual(['2Available', '2Occupied', '1Reserved', '8Guests']);
    expect(s.wrapper.findAll('.floor-summary__icon')).toHaveLength(4);
  });

  it('a zone without a colour is painted in the primary one', () => {
    expect((summary({ color: null }).wrapper.element as HTMLElement).style.getPropertyValue('--zone-color')).toBe('var(--ion-color-primary)');
  });

  // Beside the assistant docked on an 820 px tablet the page is about 460 px: the four figures alone fit, as on a phone.
  it('on a narrow page keeps the four figures, without the zone and the icons, though the window is a tablet’s', async () => {
    const wrapper = await onPage(460);
    expect(wrapper.find('.floor-summary').classes()).toContain('floor-summary--narrow');
    expect(wrapper.find('.floor-summary__zone').exists()).toBe(false);
    expect(wrapper.findAll('.floor-summary__icon')).toHaveLength(0);
    expect(wrapper.findAll('[data-stat]').map((stat) => stat.text())).toEqual(['2Available', '2Occupied', '1Reserved', '8Guests']);
  });

  it('on a page wider than a phone shows the zone and each icon', async () => {
    const wrapper = await onPage(1280);
    expect(wrapper.find('.floor-summary').classes()).not.toContain('floor-summary--narrow');
    expect(wrapper.find('.floor-summary__zone h2').text()).toBe('Dining room');
    expect(wrapper.findAll('.floor-summary__icon')).toHaveLength(4);
  });
});
