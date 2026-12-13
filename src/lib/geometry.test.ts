import { describe, expect, it } from 'vitest';
import { generateDailySet, getDayNumber } from './dailyPuzzles';
import { polygonArea, scoreSlice, splitPolygonByLine } from './geometry';
import { buildShareSummary } from './stats';

const UNIT_SQUARE = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

describe('DailySlice geometry engine', () => {
  it('computes exact Shoelace area for square and triangle', () => {
    expect(polygonArea(UNIT_SQUARE)).toBeCloseTo(1, 6);
    expect(
      polygonArea([
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 0, y: 3 },
      ])
    ).toBeCloseTo(6, 6);
  });

  it('splits unit square accurately at 50/50 and 25/75 and rejects non-cutting lines', () => {
    const mid = splitPolygonByLine(UNIT_SQUARE, { x: 0.5, y: -1 }, { x: 0.5, y: 2 });
    expect(mid.valid).toBe(true);
    expect(mid.leftPct).toBeCloseTo(50, 1);
    expect(mid.rightPct).toBeCloseTo(50, 1);

    const diag = splitPolygonByLine(UNIT_SQUARE, { x: -0.5, y: -0.5 }, { x: 1.5, y: 1.5 });
    expect(diag.valid).toBe(true);
    expect(diag.leftPct).toBeCloseTo(50, 1);

    const quarter = splitPolygonByLine(UNIT_SQUARE, { x: 0.25, y: -1 }, { x: 0.25, y: 2 });
    expect(quarter.valid).toBe(true);
    expect(Math.min(quarter.leftPct, quarter.rightPct)).toBeCloseTo(25, 1);
    expect(Math.max(quarter.leftPct, quarter.rightPct)).toBeCloseTo(75, 1);

    const miss = splitPolygonByLine(UNIT_SQUARE, { x: 2, y: 0 }, { x: 2, y: 1 });
    expect(miss.valid).toBe(false);
  });

  it('generates deterministic 5-round daily puzzles per UTC date', () => {
    const a = generateDailySet('2026-12-13');
    const b = generateDailySet('2026-12-13');
    const c = generateDailySet('2026-12-14');
    expect(a.length).toBe(5);
    expect(a).toEqual(b);
    expect(a[0].polygon).not.toEqual(c[0].polygon);
    expect(getDayNumber('2026-12-13')).toBe(13);
  });

  it('scores slices and builds Wordle-style share summary', () => {
    const s1 = scoreSlice(49.8, 50.2, 50);
    expect(s1.tier).toBe('bullseye');
    expect(s1.emoji).toBe('🟩');
    expect(s1.accuracy).toBeCloseTo(99.6, 1);

    const summary = buildShareSummary(13, 99.6, [s1]);
    expect(summary).toContain('DailySlice #13 — 99.6% Avg');
    expect(summary).toContain('🟩');
  });
});
