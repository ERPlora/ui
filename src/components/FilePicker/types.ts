import type { Component } from 'vue';

/**
 * A place of the project's own the person can take a file from (the Hub's files), lent to every `FilePicker` through
 * the shell (`chrome.fileSources`): an option of the sheet that opens its window.
 */
export interface FileSource {
  /** Its key, in the option's test hook (`<testid>-option-<id>`). */
  id: string;
  /** The option's words, in the person's language. */
  label: string;
  /** Its icon (`set:name`, baked). */
  icon: string;
  /** The window the person chooses in: it takes `FileSourceWindowProps` and emits `update:open` and `files`. */
  window: Component;
}

/** What a source's window is given: whether it is open, and what the field takes. */
export interface FileSourceWindowProps {
  open: boolean;
  /** The field's `accept` list: what it does not take is shown but cannot be chosen. */
  accept: string;
  multiple: boolean;
}

/** One option of the sheet, in the order it is offered. */
export type FilePickerOption = { kind: 'camera' } | { kind: 'photos' } | { kind: 'source'; source: FileSource } | { kind: 'device' };
