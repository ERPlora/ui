import { describe, expect, it } from 'vitest';

import { tagsThatFit } from './tagsFit';

const fit = (tags: number[], room: number) => tagsThatFit({ tags, room, gap: 4, rest: 36 });

describe('tagsThatFit: how many labels a cell shows before its «+N»', () => {
  it('all of them when they fit, with no room kept for a «+N» nobody sees', () => {
    expect(fit([60, 50, 40], 158)).toBe(3);
    expect(fit([60], 60)).toBe(1);
  });

  it('the first ones that fit beside the «+N»', () => {
    expect(fit([60, 50, 40], 157)).toBe(2);
    expect(fit([60, 50, 40], 154)).toBe(2);
    expect(fit([60, 50, 40], 153)).toBe(1);
  });

  it('never fewer than one: the first gives its own room', () => {
    expect(fit([120, 50], 80)).toBe(1);
  });

  it('all of them while the cell is not laid out', () => {
    expect(fit([60, 50, 40], 0)).toBe(3);
    expect(fit([], 100)).toBe(0);
  });
});
