import { describe, expect, it } from 'vitest';

import * as root from '../../index';
import * as components from '../index';
import { decimalFieldText, serverDecimal } from './decimal';
import DecimalInput from './DecimalInput.vue';
import { readFigure, serverWhole, twoWaysText } from './figure';
import * as entry from './index';

describe('DecimalInput entry points', () => {
  it('the folder exports the field and its reader', () => {
    expect([entry.DecimalInput, entry.serverDecimal, entry.serverWhole, entry.decimalFieldText, entry.readFigure, entry.twoWaysText]).toEqual([
      DecimalInput,
      serverDecimal,
      serverWhole,
      decimalFieldText,
      readFigure,
      twoWaysText,
    ]);
  });

  it('they are part of `@erplora/ui/components` and of the package root', () => {
    for (const name of ['DecimalInput', 'serverDecimal', 'serverWhole', 'decimalFieldText', 'readFigure', 'twoWaysText']) {
      expect((components as Record<string, unknown>)[name], name).toBe((entry as Record<string, unknown>)[name]);
      expect((root as Record<string, unknown>)[name], name).toBe((entry as Record<string, unknown>)[name]);
    }
  });
});
