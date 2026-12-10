import type { FloorTableShape } from './model';

export const MAX_SEATS = 12;

/** How far a seat is from the edge of its table, in sides of the plan's usual table. */
const OUT = 0.1;
const ROUND_OUT = 0.08;

/** A seat's point on the edge of its table, in percent of it, and how far out of it the seat is drawn. */
export interface SeatSpot {
  x: number;
  y: number;
  dx: number;
  dy: number;
  rotation: number;
}

function countFor(capacity: number): number {
  return Math.min(MAX_SEATS, Math.max(1, Math.floor(capacity)));
}

/** To three decimals, and never `-0`. */
function rounded(value: number): number {
  return Math.round(value * 1000) / 1000 || 0;
}

function roundSpots(count: number): SeatSpot[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
    return {
      x: rounded(50 + Math.cos(angle) * 50),
      y: rounded(50 + Math.sin(angle) * 50),
      dx: rounded(Math.cos(angle) * ROUND_OUT),
      dy: rounded(Math.sin(angle) * ROUND_OUT),
      rotation: Math.round((angle * 180) / Math.PI) + 90,
    };
  });
}

function sideSpots(side: number, count: number): SeatSpot[] {
  return Array.from({ length: count }, (_, index) => {
    const at = ((index + 1) / (count + 1)) * 100;
    if (side === 0) return { x: at, y: 0, dx: 0, dy: -OUT, rotation: 0 };
    if (side === 1) return { x: 100, y: at, dx: OUT, dy: 0, rotation: 90 };
    if (side === 2) return { x: 100 - at, y: 100, dx: 0, dy: OUT, rotation: 0 };
    return { x: 0, y: 100 - at, dx: -OUT, dy: 0, rotation: 90 };
  });
}

function sideCounts(count: number, ratio: number): number[] {
  const counts = [1, 1, 1, 1];
  const weights = [Math.max(0.1, ratio), 1, Math.max(0.1, ratio), 1];
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  for (let index = 0; index < count - 4; index += 1) {
    const desired = weights.map((weight) => (weight * count) / total);
    const next = desired
      .map((value, side) => ({ side, need: value - counts[side] }))
      .sort((a, b) => b.need - a.need)[0].side;
    counts[next] += 1;
  }
  return counts;
}

function angularSpots(count: number, ratio: number): SeatSpot[] {
  if (count < 4) {
    const four = sideCounts(4, ratio).flatMap((sideCount, side) => sideSpots(side, sideCount));
    if (count === 1) return [four[0]];
    if (count === 2) return [four[1], four[3]];
    return [four[0], four[1], four[3]];
  }
  return sideCounts(count, ratio).flatMap((sideCount, side) => sideSpots(side, sideCount));
}

export function seatSpots(capacity: number, shape: FloorTableShape, ratio: number): SeatSpot[] {
  const count = countFor(capacity);
  return shape === 'round' ? roundSpots(count) : angularSpots(count, ratio);
}

export function filledSeats(capacity: number, guests: number | null): number {
  const seats = countFor(capacity);
  if (!guests || guests <= 0) return 0;
  const filled = Math.max(1, Math.round((guests / Math.max(1, capacity)) * seats));
  return Math.min(seats, filled);
}
