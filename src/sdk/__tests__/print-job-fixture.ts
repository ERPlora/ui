// A print job as the device takes it from the hub: a receipt for a network printer, one copy, no drawer, no profile.
import type { PrintJob } from '../print-job';

export function printJob(overrides: Partial<PrintJob> = {}): PrintJob {
  return {
    jobId: 'job-1',
    role: 'receipt',
    kind: 'document',
    documentType: 'receipt',
    document: { total: '12.00' },
    copyDocument: null,
    format: 'receipt',
    html: '',
    copies: 1,
    openDrawer: false,
    printerId: 'printer-1',
    target: 'network:192.168.1.50:9100',
    paperWidth: 80,
    profile: null,
    attempts: 1,
    ...overrides,
  };
}
