import { describe, expect, it } from 'vitest';

import { previewWidths } from './previewWidths';

describe('previewWidths: the columns of the preview of the first row', () => {
  it('share the row evenly while the widest word of each fits in its part', () => {
    expect(previewWidths({ availablePx: 558, needs: [120, 0, 90, 0], crowded: false })).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('keep the first column of a crowded row at 16% of it while its word fits', () => {
    expect(previewWidths({ availablePx: 558, needs: [80, 0, 0, 0, 60, 0], crowded: true })).toEqual(['16%', undefined, undefined, undefined, undefined, undefined]);
  });

  it('give a column whose widest word needs more than its part that width, and the others share what it leaves', () => {
    // «Customers» beside its icon needs 142px of the 139.5px each of four columns gets.
    expect(previewWidths({ availablePx: 558, needs: [142, 0, 120, 0], crowded: false })).toEqual(['142px', undefined, undefined, undefined]);
    // A status of one long word in a crowded row of six, where each column but the first gets about 94px.
    expect(previewWidths({ availablePx: 558, needs: [80, 0, 0, 0, 103, 0], crowded: true })).toEqual(['16%', undefined, undefined, undefined, '103px', undefined]);
    expect(previewWidths({ availablePx: 558, needs: [100, 0, 0, 0, 0, 0], crowded: true })).toEqual(['100px', undefined, undefined, undefined, undefined, undefined]);
  });

  it('change nothing while the row is not laid out, nor for a lone column', () => {
    expect(previewWidths({ availablePx: 0, needs: [142, 0, 120, 0], crowded: false })).toEqual([undefined, undefined, undefined, undefined]);
    expect(previewWidths({ availablePx: 0, needs: [80, 0, 0, 0, 103, 0], crowded: true })).toEqual(['16%', undefined, undefined, undefined, undefined, undefined]);
    expect(previewWidths({ availablePx: 558, needs: [900], crowded: false })).toEqual([undefined]);
  });
});
