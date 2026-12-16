// A record a list opens in a window over itself, by its id: the table keeps that id in the address (`v-model:record`),
// so a reload or a link opens the window again, read from the server when the list does not show it.
import { computed, type Ref, ref, shallowRef, watch, type WritableComputedRef } from 'vue';

import { toastError } from '../../shell/toast';

export interface RecordWindowOptions<T extends { id: string }> {
  /** The rows the list shows now: one of them opens without asking the server. */
  rows: () => readonly T[];
  /** The record of a link the list does not show. A refusal's words are said in a toast. */
  read: (id: string) => Promise<T>;
  /** Said when the read fails without words of its own. */
  readError: () => string;
  /** Who may not open a record from its row gets no window from a link either. Everyone, when left out. */
  allowed?: () => boolean;
}

export interface RecordWindow<T> {
  /** The id the table keeps in the address: its `v-model:record`. */
  record: Ref<string | null>;
  /** What the window shows: the record, or `null` for a new one. It stays while the window closes. */
  shown: Ref<T | null>;
  /** The window's `v-model:open`: closed with its own button or after saving, its record leaves the address. */
  open: WritableComputedRef<boolean>;
  /** A tap on a row: the window opens on it and its id goes to the address. */
  show: (row: T) => void;
  /** «New»: the same window, empty and without an address. */
  create: () => void;
}

/** The row of the list with that id or, when the list does not show it, the record read from the server; a read that
 *  fails says why and gives `null`. */
async function findRecord<T extends { id: string }>(id: string, options: RecordWindowOptions<T>): Promise<T | null> {
  const row = options.rows().find((candidate) => candidate.id === id);
  if (row) return row;
  try {
    return await options.read(id);
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : options.readError());
    return null;
  }
}

export function useRecordWindow<T extends { id: string }>(options: RecordWindowOptions<T>): RecordWindow<T> {
  const record = ref<string | null>(null);
  // The row itself, not a reactive copy: the window gets the very object of the list.
  const shown = shallowRef(null) as Ref<T | null>;
  const opened = ref(false);
  const allowed = options.allowed ?? (() => true);

  async function follow(id: string | null): Promise<void> {
    if (id === null || !allowed()) {
      record.value = null;
      opened.value = false;
      return;
    }
    const found = await findRecord(id, options);
    if (record.value !== id) return;
    if (!found) {
      record.value = null;
      return;
    }
    shown.value = found;
    opened.value = true;
  }

  watch(record, (id) => void follow(id));

  const open = computed({
    get: () => opened.value,
    set: (value: boolean) => {
      opened.value = value;
      if (!value) record.value = null;
    },
  });

  return {
    record,
    shown,
    open,
    show: (row) => {
      record.value = row.id;
    },
    create: () => {
      shown.value = null;
      opened.value = true;
    },
  };
}
