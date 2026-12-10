import { describe, expect, it } from 'vitest';

import { filledSeats, MAX_SEATS, seatSpots } from './seats';

const shapes = ['square', 'round', 'rectangle'] as const;

describe('seatSpots', () => {
  it.each([1, 2, 3, 4, 6, 8])('draws a seat for each of %i places on every shape', (capacity) => {
    for (const shape of shapes) {
      const spots = seatSpots(capacity, shape, 1);
      expect(spots).toHaveLength(capacity);
      expect(new Set(spots.map((spot) => `${spot.x}:${spot.y}`)).size).toBe(capacity);
      for (const spot of spots) {
        expect(spot.x).toBeGreaterThanOrEqual(0);
        expect(spot.x).toBeLessThanOrEqual(100);
        expect(spot.y).toBeGreaterThanOrEqual(0);
        expect(spot.y).toBeLessThanOrEqual(100);
      }
    }
  });

  it('places four seats at the four sides of a square table', () => {
    expect(seatSpots(4, 'square', 1)).toEqual([
      { x: 50, y: 0, dx: 0, dy: -0.1, rotation: 0 },
      { x: 100, y: 50, dx: 0.1, dy: 0, rotation: 90 },
      { x: 50, y: 100, dx: 0, dy: 0.1, rotation: 0 },
      { x: 0, y: 50, dx: -0.1, dy: 0, rotation: 90 },
    ]);
  });

  it('leaves every seat as far from its table, whatever its size, shape and ratio', () => {
    for (const [shape, ratio, gap] of [['square', 1, 0.1], ['rectangle', 2.2, 0.1], ['rectangle', 0.45, 0.1], ['round', 1, 0.08]] as const) {
      for (const spot of seatSpots(10, shape, ratio)) expect(Math.hypot(spot.dx, spot.dy)).toBeCloseTo(gap);
    }
  });

  it('distributes seats around a round table', () => {
    const spots = seatSpots(4, 'round', 1);
    expect(spots[0]).toMatchObject({ x: 50, y: 0, dy: -0.08 });
    expect(spots[1]).toMatchObject({ x: 100, y: 50, dx: 0.08 });
    expect(spots[2]).toMatchObject({ y: 100, dy: 0.08 });
    expect(spots[3]).toMatchObject({ x: 0, dx: -0.08 });
  });

  it('uses the width-to-height ratio to spread rectangular seats', () => {
    const wide = seatSpots(8, 'rectangle', 1.8);
    const square = seatSpots(8, 'square', 1);
    expect(wide.filter((spot) => spot.y === 0 || spot.y === 100).length).toBeGreaterThan(
      square.filter((spot) => spot.y === 0 || spot.y === 100).length,
    );
  });

  it('caps large capacities at twelve seats and clamps invalid input', () => {
    expect(MAX_SEATS).toBe(12);
    expect(seatSpots(13, 'rectangle', 1)).toHaveLength(12);
    expect(seatSpots(100, 'round', 1)).toHaveLength(12);
    expect(seatSpots(0, 'square', 1)).toHaveLength(1);
    expect(seatSpots(4.8, 'square', 1)).toHaveLength(4);
  });
});

describe('filledSeats', () => {
  it('fills the seated guests, including more guests than capacity', () => {
    expect(filledSeats(4, 3)).toBe(3);
    expect(filledSeats(4, 8)).toBe(4);
    expect(filledSeats(4, null)).toBe(0);
  });

  it('fills a proportional share when capacity has more than twelve places', () => {
    expect(filledSeats(24, 6)).toBe(3);
    expect(filledSeats(24, 23)).toBe(12);
    expect(filledSeats(100, 1)).toBe(1);
  });
});
