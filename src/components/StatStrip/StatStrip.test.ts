// StatStrip — the strip of figures over a list: a named group of pressable figure cards in one compact row, the figure the
// list shows pressed; pressing another picks it, pressing the picked one again picks none. Loading and error are the
// strip's, painted on every card, and Retry asks the page once.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import * as root from '../../index';
import * as components from '../index';
import StatCard from '../StatCard/StatCard.vue';
import * as entry from './index';
import StatStrip from './StatStrip.vue';
import type { StatStripFigure } from './types';

const FIGURES: StatStripFigure[] = [
  { key: 'invoiced', label: 'Invoiced', value: '€14,520.00', note: '12 invoices', icon: 'ion:receipt-outline', tone: 4 },
  { key: 'pending', label: 'Still to collect', value: '€1,331.00', note: '3 invoices', icon: 'ion:time-outline', tone: 5 },
  { key: 'overdue', label: 'Overdue', value: '€0.00', note: '0 invoices', icon: 'ion:alert-circle-outline', tone: 3 },
];

type Props = InstanceType<typeof StatStrip>['$props'];

function mountStrip(props: Partial<Props> = {}) {
  const wrapper = mount(StatStrip, {
    props: { label: 'Totals of the list', figures: FIGURES, testid: 'figures', ...props } as Props,
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
  const cards = () => wrapper.findAllComponents(StatCard);
  return { wrapper, cards };
}

describe('StatStrip entry points', () => {
  it('is exported by its folder, by @erplora/ui/components and by the package root', () => {
    expect(entry.StatStrip).toBe(StatStrip);
    expect((components as Record<string, unknown>).StatStrip).toBe(StatStrip);
    expect((root as Record<string, unknown>).StatStrip).toBe(StatStrip);
  });
});

describe('StatStrip', () => {
  it('is a group named for a screen reader, in the compact row over a list', () => {
    const { wrapper } = mountStrip();
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['ep-stat-grid', 'ep-stat-grid--strip']));
    expect([wrapper.attributes('role'), wrapper.attributes('aria-label'), wrapper.attributes('data-testid')]).toEqual([
      'group',
      'Totals of the list',
      'figures',
    ]);
  });

  it('paints a figure card for each figure, in order, with its test id', () => {
    const { cards } = mountStrip();
    expect(
      cards().map((card) => [card.props('label'), card.props('value'), card.props('note'), card.props('icon'), card.props('tone'), card.props('testid')]),
    ).toEqual([
      ['Invoiced', '€14,520.00', '12 invoices', 'ion:receipt-outline', 4, 'figures-invoiced'],
      ['Still to collect', '€1,331.00', '3 invoices', 'ion:time-outline', 5, 'figures-pending'],
      ['Overdue', '€0.00', '0 invoices', 'ion:alert-circle-outline', 3, 'figures-overdue'],
    ]);
  });

  it.each([
    ['invoiced', [true, false, false]],
    ['overdue', [false, false, true]],
    [null, [false, false, false]],
  ])('with %s picked, only that figure is pressed, and every one is a toggle', (picked, pressed) => {
    const { cards } = mountStrip({ picked });
    expect(cards().map((card) => card.props('pressed'))).toEqual(pressed);
  });

  it('pressing a figure picks it; pressing the picked one again picks none', () => {
    const { wrapper, cards } = mountStrip({ picked: 'invoiced' });
    cards()[2].vm.$emit('press');
    cards()[0].vm.$emit('press');
    expect(wrapper.emitted('pick')).toEqual([['overdue'], [null]]);
  });

  it('loading and error are the strip’s: every card shows them, and Retry asks the page once', () => {
    expect(mountStrip({ loading: true }).cards().map((card) => card.props('loading'))).toEqual([true, true, true]);
    const { wrapper, cards } = mountStrip({ error: true });
    expect(cards().map((card) => card.props('error'))).toEqual([true, true, true]);
    cards()[1].vm.$emit('retry');
    expect(wrapper.emitted('retry')).toEqual([[]]);
  });

  it('without a test id names no card', () => {
    const { cards } = mountStrip({ testid: undefined });
    expect(cards().map((card) => card.props('testid'))).toEqual([undefined, undefined, undefined]);
  });
});
