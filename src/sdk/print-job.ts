// A print job as the hub hands it in a `job` frame, and the device's error as the hub keeps it in a `failed` one.

/** The printer's print profile, as the installed app's printing commands take it (`profile`): what it composes the
 *  ESC/POS paper with. */
export interface PrintProfile {
  paperWidth: number;
  /** `graphic` (the paper as an image) or `text`. */
  printMode: string;
  /** How graphic mode draws the image: `raster` (GS v 0), `graphics` (GS ( L) or `column` (ESC *). */
  graphicCommand: string;
  encoding: string;
  /** The `n` of `ESC t n`; `null` selects no table. */
  codeTable: number | null;
  autoCut: boolean;
}

/** A job as the hub hands it in a `job` frame, camelCased. */
export interface PrintJob {
  jobId: string;
  role: string;
  /** `document` (a ticket, an order…), `test_page` or `drawer`. */
  kind: string;
  documentType: string;
  /** The first copy. */
  document: Record<string, unknown>;
  /** Every copy after the first (a receipt or an invoice marked duplicate); none with one copy. */
  copyDocument: Record<string, unknown> | null;
  /** `receipt` (a thermal printer) or `a4` (the system printer, with its page in `html`). */
  format: string;
  html: string;
  copies: number;
  openDrawer: boolean;
  /** The printer's id in the hub. */
  printerId: string;
  /** The printer as the installed app's commands take it (`network:<ip>:<port>`, `bluetooth:<mac>`, `usb:<queue>`). */
  target: string;
  paperWidth: number;
  /** None for the system printer, which prints A4 pages through the computer's dialog. */
  profile: PrintProfile | null;
  attempts: number;
}

/** The installed app's code for a job it cut off with part of it already written: nobody knows whether it came out. */
export const PRINT_OUTCOME_UNKNOWN = 'print_outcome_unknown';

/** What reached the printer of a job that failed, as the hub's `failed` frame says it (`printing`'s `delivery`). */
export type Delivery = 'not_sent' | 'unknown';

/** A job that failed after one of its copies came out: printed again, it would bring a second original. It keeps the
 *  app's words of what failed. */
export class PrintedInPart extends Error {
  constructor(cause: unknown) {
    super(errorText(cause), { cause });
    this.name = 'PrintedInPart';
  }
}

/** Read from the app's code, never from its words: the app rejects with the bare code (`HardwareError`). */
export function deliveryOf(error: unknown): Delivery {
  return error === PRINT_OUTCOME_UNKNOWN || error instanceof PrintedInPart ? 'unknown' : 'not_sent';
}

/** The longest error the hub keeps (`printing`'s `DeviceError`): a longer one would be refused as a bad frame. */
export const MAX_ERROR_LENGTH = 500;

/** The device's error as the hub keeps it: text, never empty, at most {@link MAX_ERROR_LENGTH} characters. */
export function errorText(error: unknown): string {
  let text: string;
  if (typeof error === 'string') text = error;
  else if (error instanceof Error) text = error.message;
  else {
    try {
      text = JSON.stringify(error) ?? String(error);
    } catch {
      text = String(error);
    }
  }
  text = text.trim() || 'the device could not print';
  return text.slice(0, MAX_ERROR_LENGTH);
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function textOf(source: Record<string, unknown>, key: string): string {
  return typeof source[key] === 'string' ? (source[key] as string) : '';
}

// The hub camelCases only the frame's own keys: the profile inside it keeps the hub's names.
function profileOf(value: unknown): PrintProfile | null {
  const profile = recordOf(value);
  if (profile === null) return null;
  return {
    paperWidth: Number(profile.paper_width) || 0,
    printMode: textOf(profile, 'print_mode'),
    graphicCommand: textOf(profile, 'graphic_command'),
    encoding: textOf(profile, 'encoding'),
    codeTable: Number.isInteger(profile.code_table) ? (profile.code_table as number) : null,
    autoCut: profile.auto_cut === true,
  };
}

export function jobOf(frame: Record<string, unknown>): PrintJob {
  const text = (key: string) => textOf(frame, key);
  return {
    jobId: text('jobId'),
    role: text('role'),
    kind: text('kind') || 'document',
    documentType: text('documentType'),
    // Passed on as it came: a document that is not an object is not repaired into an empty one, the printer refuses it
    // and the hub is told (a corrupt row shows instead of cutting blank paper).
    document: (frame.document ?? {}) as Record<string, unknown>,
    copyDocument: recordOf(frame.copyDocument),
    format: text('format') || 'receipt',
    html: text('html'),
    copies: Number.isInteger(frame.copies) && (frame.copies as number) > 0 ? (frame.copies as number) : 1,
    openDrawer: frame.openDrawer === true,
    printerId: text('printerId'),
    target: text('target'),
    paperWidth: Number(frame.paperWidth) || 0,
    profile: profileOf(frame.profile),
    attempts: Number(frame.attempts) || 0,
  };
}
