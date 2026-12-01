import { describe, expect, it } from 'vitest';

import { deliveryOf, errorText, jobOf, MAX_ERROR_LENGTH, PRINT_OUTCOME_UNKNOWN, PrintedInPart } from './print-job';

const JOB = {
  jobId: 'j1',
  role: 'kitchen',
  kind: 'test_page',
  documentType: 'order',
  document: { lines: [] },
  copyDocument: { duplicate: true },
  format: 'a4',
  html: '<p>Hi</p>',
  copies: 2,
  openDrawer: true,
  printerId: 'p1',
  target: 'network:10.0.0.9:9100',
  paperWidth: 80,
  attempts: 3,
};

/** The printer's profile as the hub writes it: only the frame's own keys are camelCased. */
const FRAME_PROFILE = {
  paper_width: 58,
  print_mode: 'text',
  graphic_command: 'column',
  encoding: 'cp850',
  code_table: 2,
  auto_cut: false,
};

/** The same profile as the installed app's printing commands take it. */
const PROFILE = { paperWidth: 58, printMode: 'text', graphicCommand: 'column', encoding: 'cp850', codeTable: 2, autoCut: false };

describe('deliveryOf', () => {
  it('says unknown only for the app\'s own code of a job cut off with part of it written', () => {
    expect(PRINT_OUTCOME_UNKNOWN).toBe('print_outcome_unknown');
    expect(deliveryOf('print_outcome_unknown')).toBe('unknown');
  });

  it('a job that already printed part of its copies is unknown, and keeps the words of what failed', () => {
    const failure = new PrintedInPart('printer_unreachable: 192.168.1.50:9100');
    expect([deliveryOf(failure), errorText(failure)]).toEqual(['unknown', 'printer_unreachable: 192.168.1.50:9100']);
    expect(errorText(new PrintedInPart(new Error('out of paper')))).toBe('out of paper');
  });

  it('reads the code, never the words: anything else reached nothing', () => {
    expect([
      deliveryOf('printer_unreachable'),
      deliveryOf('print_outcome_unknown: 192.168.1.50 cut off'),
      deliveryOf(new Error('print_outcome_unknown')),
      deliveryOf({ code: 'print_outcome_unknown' }),
      deliveryOf(undefined),
    ]).toEqual(['not_sent', 'not_sent', 'not_sent', 'not_sent', 'not_sent']);
  });
});

describe('errorText', () => {
  it('keeps a string, an Error by its message, and anything else as JSON', () => {
    expect([errorText('No paper'), errorText(new Error('Printer offline')), errorText({ code: 7 })]).toEqual([
      'No paper',
      'Printer offline',
      '{"code":7}',
    ]);
  });

  it('writes with String() what JSON cannot', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect([errorText(undefined), errorText(loop), errorText(10n)]).toEqual(['undefined', '[object Object]', '10']);
  });

  it('trims, is never empty, and is cut at the length the hub keeps once trimmed', () => {
    expect([errorText('  jam  '), errorText('   '), errorText(new Error(''))]).toEqual([
      'jam',
      'the device could not print',
      'the device could not print',
    ]);
    expect(errorText(` ${'x'.repeat(MAX_ERROR_LENGTH + 1)}`)).toBe('x'.repeat(MAX_ERROR_LENGTH));
    expect(MAX_ERROR_LENGTH).toBe(500);
  });
});

describe('jobOf', () => {
  it('reads every field of a job frame', () => {
    expect(jobOf({ type: 'job', ...JOB, profile: FRAME_PROFILE })).toEqual({ ...JOB, profile: PROFILE });
  });

  it("takes the printer's profile under the names the app's commands use, none when the frame has none", () => {
    expect([jobOf({ profile: null }).profile, jobOf({ profile: 'text' }).profile, jobOf({ profile: [] }).profile]).toEqual([
      null,
      null,
      null,
    ]);
    const noTable = jobOf({ profile: { ...FRAME_PROFILE, code_table: null, auto_cut: true } }).profile;
    expect([noTable?.codeTable, noTable?.autoCut]).toEqual([null, true]);
    const odd = jobOf({ profile: { paper_width: 'wide', print_mode: 1, code_table: 1.5, auto_cut: 'yes' } }).profile;
    expect(odd).toEqual({ paperWidth: 0, printMode: '', graphicCommand: '', encoding: '', codeTable: null, autoCut: false });
  });

  it('fills what the frame leaves out: a document on a receipt, one copy, no drawer', () => {
    expect(jobOf({ type: 'job' })).toEqual({
      jobId: '',
      role: '',
      kind: 'document',
      documentType: '',
      document: {},
      copyDocument: null,
      format: 'receipt',
      html: '',
      copies: 1,
      openDrawer: false,
      printerId: '',
      target: '',
      paperWidth: 0,
      profile: null,
      attempts: 0,
    });
  });

  it('takes text only from strings, a copy only from an object, and copies only as a positive whole number', () => {
    const odd = jobOf({ jobId: 7, role: null, copyDocument: ['a'], copies: 1.5, openDrawer: 'yes', paperWidth: 'wide', attempts: '2' });
    expect([odd.jobId, odd.role, odd.copyDocument, odd.copies, odd.openDrawer, odd.paperWidth, odd.attempts]).toEqual([
      '',
      '',
      null,
      1,
      false,
      0,
      2,
    ]);
    expect([jobOf({ copies: 0 }).copies, jobOf({ copies: -2 }).copies, jobOf({ copies: 3 }).copies]).toEqual([1, 1, 3]);
    expect([jobOf({ copyDocument: null }).copyDocument, jobOf({ copyDocument: 'x' }).copyDocument]).toEqual([null, null]);
  });

  it('passes a document on as it came, even one that is not an object', () => {
    expect([jobOf({ document: 'broken' }).document, jobOf({ document: false }).document, jobOf({ document: null }).document]).toEqual([
      'broken',
      false,
      {},
    ]);
  });
});
