import type { StatCardTone } from '../StatCard/types';

/** One figure of the strip, already in words: what the page reads and formats. */
export interface StatStripFigure {
  /** What the page knows the figure by; `pick` gives it back. */
  key: string;
  label: string;
  /** The figure, formatted by the page; none (or blank) is the card's empty state. */
  value?: string | null;
  note?: string;
  /** `set:name` of a registered icon. */
  icon: string;
  tone?: StatCardTone;
}
