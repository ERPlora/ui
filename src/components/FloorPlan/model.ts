// Every text arrives in the person's language: the components only lay it out.

export type FloorTableStatus = 'available' | 'occupied' | 'reserved' | 'blocked';
export type FloorTableShape = 'square' | 'round' | 'rectangle';
export type FloorTimerTone = 'normal' | 'warning' | 'critical';

/** What `TableGlyph` draws: a seat per place, filled by the guests, and the arc of the time occupied. */
export interface FloorGlyphTable {
  status: FloorTableStatus;
  shape: FloorTableShape;
  capacity: number;
  guests: number | null;
  /** Width over height of the table as painted: how its seats share the sides. */
  ratio: number;
  tone: FloorTimerTone;
  /** How far the time occupied has gone towards the critical one, 0–100. */
  progress: number;
  /** One of the bills open at an occupied table has been requested: the mark is that bill's, not the table's. Painted
   *  apart, with `FLOOR_BILL_ICON` by its status; ignored on any other table. */
  billRequested?: boolean;
}

export interface FloorTable extends FloorGlyphTable {
  id: string;
  number: string;
  /** Inside the table: the time occupied, the hour of its reservation or its status. */
  short: string;
  /** The status in words. */
  statusLabel: string;
  /** Under the table on the plan: the status with the seats, or the seats alone when `short` says the status. */
  caption: string;
  /** The places, or the guests over the places. */
  pax: string;
  /** The bill of an occupied table in the business's currency, written with `formatMoney`; unset without one. */
  amount?: string;
  /** Who holds its reservation and from what hour; empty without one. */
  holder: string;
  holdTime: string;
  /** It has been occupied for a measured time, and `short` says it. */
  timed: boolean;
  /** Everything above in one sentence, for a screen reader. */
  accessible: string;
  /** While a destination is picked: `true` may be picked, `false` is dimmed; unset when nothing is picked. */
  pickable?: boolean;
  testid?: string;
}

/** Where a table is painted on the plan, in pixels; `slot` is the width of the place it owns, its label's limit, and
 *  `unit` the side of the plan's usual table, which sizes the texts, the seats and the arc of every one. */
export interface FloorBox {
  x: number;
  y: number;
  width: number;
  height: number;
  slot: number;
  unit: number;
}

export interface FloorZoneTab {
  id: string;
  name: string;
  /** An Ionic colour name (`primary`, `tertiary`…). */
  color: string;
  /** The occupied tables over those in service, given together with `said`; without them the tab names the zone only. */
  occupied?: number;
  total?: number;
  /** `occupied` of `total` in words, for a screen reader. */
  said?: string;
  testid?: string;
}

/** A reservation whose hold paints a table Reserved right now, as the page words it («Ana · 19:00 · 2 pax»). */
export interface FloorParty {
  /** The reservation's id. */
  id: string;
  text: string;
}

/** The choice of `FloorPartyChoice` that says the party has no reservation. */
export const FLOOR_WALK_IN = 'walk-in';

export type FloorStatKey = 'available' | 'occupied' | 'reserved' | 'guests';

export interface FloorStat {
  key: FloorStatKey;
  value: number;
  label: string;
}

export const FLOOR_STATUS_ICONS: Readonly<Record<FloorTableStatus, string>> = Object.freeze({
  available: 'ion:checkmark-circle-outline',
  occupied: 'ion:people-outline',
  reserved: 'ion:time-outline',
  blocked: 'ion:ban-outline',
});

export const FLOOR_BILL_ICON = 'ion:receipt-outline';

export const FLOOR_STAT_ICONS: Readonly<Record<FloorStatKey, string>> = Object.freeze({
  available: 'ion:checkmark-circle-outline',
  occupied: 'ion:people-outline',
  reserved: 'ion:time-outline',
  guests: 'ion:person-outline',
});

/** What an occupied table shows as its bill; any other table shows none, whatever it carries. */
export function occupiedAmount(table: Pick<FloorTable, 'status' | 'amount'>): string {
  return table.status === 'occupied' ? (table.amount ?? '') : '';
}

export function isBillRequested(table: Pick<FloorGlyphTable, 'status' | 'billRequested'>): boolean {
  return table.status === 'occupied' && table.billRequested === true;
}

/** The icon by a table's written status: the bill's once it is requested, its status's otherwise. */
export function statusIcon(table: Pick<FloorGlyphTable, 'status' | 'billRequested'>): string {
  return isBillRequested(table) ? FLOOR_BILL_ICON : FLOOR_STATUS_ICONS[table.status];
}

export function zoneColor(color: string | null | undefined): string {
  return `var(--ion-color-${color || 'primary'})`;
}
