export interface Point {
  x: number;
  y: number;
}

/**
 * Shoelace polygon area (always >= 0).
 */
export function polygonArea(pts: Point[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

function crossZ(a: Point, b: Point, p: Point): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}

function intersectSegments(p1: Point, p2: Point, a: Point, b: Point): Point {
  const c1 = crossZ(a, b, p1);
  const c2 = crossZ(a, b, p2);
  const denom = c1 - c2;
  if (Math.abs(denom) < 1e-10) {
    return { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
  }
  const t = c1 / denom;
  return {
    x: p1.x + t * (p2.x - p1.x),
    y: p1.y + t * (p2.y - p1.y),
  };
}

/**
 * Sutherland–Hodgman half-plane polygon clipper against infinite line a -> b.
 */
export function clipPolygonHalfPlane(
  poly: Point[],
  a: Point,
  b: Point,
  keepLeft: boolean
): Point[] {
  if (poly.length < 3) return [];
  const sign = keepLeft ? 1 : -1;
  const output: Point[] = [];
  const n = poly.length;

  for (let i = 0; i < n; i++) {
    const curr = poly[i];
    const prev = poly[(i + n - 1) % n];
    const currInside = crossZ(a, b, curr) * sign >= -1e-9;
    const prevInside = crossZ(a, b, prev) * sign >= -1e-9;

    if (currInside) {
      if (!prevInside) {
        output.push(intersectSegments(prev, curr, a, b));
      }
      output.push(curr);
    } else if (prevInside) {
      output.push(intersectSegments(prev, curr, a, b));
    }
  }

  // Deduplicate near-identical consecutive points
  const deduped: Point[] = [];
  for (const pt of output) {
    const last = deduped[deduped.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 1e-7) {
      deduped.push(pt);
    }
  }
  if (deduped.length > 2) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 1e-7) {
      deduped.pop();
    }
  }
  return deduped;
}

export interface SliceSplitResult {
  valid: boolean;
  leftPoly: Point[];
  rightPoly: Point[];
  leftPct: number;
  rightPct: number;
}

/**
 * Splits a polygon by infinite line passing through a -> b and returns area percentages.
 */
export function splitPolygonByLine(poly: Point[], a: Point, b: Point): SliceSplitResult {
  if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-5) {
    return { valid: false, leftPoly: [], rightPoly: [], leftPct: 0, rightPct: 0 };
  }
  const totalArea = polygonArea(poly);
  if (totalArea <= 1e-9) {
    return { valid: false, leftPoly: [], rightPoly: [], leftPct: 0, rightPct: 0 };
  }

  const leftPoly = clipPolygonHalfPlane(poly, a, b, true);
  const rightPoly = clipPolygonHalfPlane(poly, a, b, false);
  const leftArea = polygonArea(leftPoly);
  const rightArea = polygonArea(rightPoly);

  const leftPct = (leftArea / totalArea) * 100;
  const rightPct = (rightArea / totalArea) * 100;

  if (leftPoly.length < 3 || rightPoly.length < 3 || Math.min(leftPct, rightPct) < 0.2) {
    return { valid: false, leftPoly: [], rightPoly: [], leftPct: 0, rightPct: 0 };
  }

  return {
    valid: true,
    leftPoly,
    rightPoly,
    leftPct: Number(leftPct.toFixed(1)),
    rightPct: Number((100 - Number(leftPct.toFixed(1))).toFixed(1)),
  };
}

export type ScoreTier = 'bullseye' | 'sharp' | 'clean' | 'off';

export interface SliceScore {
  smallerPct: number;
  largerPct: number;
  targetSmallerPct: number;
  errorPct: number;
  accuracy: number;
  tier: ScoreTier;
  label: string;
  emoji: string;
}

export function scoreSlice(
  leftPct: number,
  rightPct: number,
  targetSmallerPct: number
): SliceScore {
  const smallerPct = Number(Math.min(leftPct, rightPct).toFixed(1));
  const largerPct = Number(Math.max(leftPct, rightPct).toFixed(1));
  const errorPct = Number(Math.abs(smallerPct - targetSmallerPct).toFixed(1));
  const accuracy = Number(Math.max(0, 100 - errorPct * 2).toFixed(1));

  if (errorPct <= 0.5) {
    return {
      smallerPct,
      largerPct,
      targetSmallerPct,
      errorPct,
      accuracy,
      tier: 'bullseye',
      label: 'BULLSEYE!',
      emoji: '🟩',
    };
  }
  if (errorPct <= 1.8) {
    return {
      smallerPct,
      largerPct,
      targetSmallerPct,
      errorPct,
      accuracy,
      tier: 'sharp',
      label: 'RAZOR SHARP',
      emoji: '🟩',
    };
  }
  if (errorPct <= 4.5) {
    return {
      smallerPct,
      largerPct,
      targetSmallerPct,
      errorPct,
      accuracy,
      tier: 'clean',
      label: 'CLOSE CUT',
      emoji: '🟨',
    };
  }
  return {
    smallerPct,
    largerPct,
    targetSmallerPct,
    errorPct,
    accuracy,
    tier: 'off',
    label: 'OFF TARGET',
    emoji: '🟧',
  };
}
