import type { Point } from './geometry';

export interface SlicePuzzle {
  round: number;
  title: string;
  targetSmallerPct: number;
  polygon: Point[];
  fillColor: string;
  strokeColor: string;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTES = [
  { fill: '#FFE4E6', stroke: '#E11D48' },
  { fill: '#FEF3C7', stroke: '#D97706' },
  { fill: '#DBEAFE', stroke: '#2563EB' },
  { fill: '#D1FAE5', stroke: '#059669' },
  { fill: '#EDE9FE', stroke: '#7C3AED' },
];

function generateConvexPolygon(rand: () => number, sides: number): Point[] {
  const angles: number[] = [];
  const step = (Math.PI * 2) / sides;
  const baseAngle = rand() * Math.PI * 2;
  for (let i = 0; i < sides; i++) {
    const jitter = (rand() - 0.5) * step * 0.42;
    angles.push(baseAngle + i * step + jitter);
  }
  angles.sort((a, b) => a - b);

  // Build radial points with mild eccentricity so shapes are interesting yet clean
  const stretchX = 0.78 + rand() * 0.44;
  const stretchY = 0.78 + rand() * 0.44;
  const raw: Point[] = angles.map((ang) => {
    const r = 0.24 + rand() * 0.14;
    return {
      x: 0.5 + Math.cos(ang) * r * stretchX,
      y: 0.5 + Math.sin(ang) * r * stretchY,
    };
  });

  // Normalize bounding box cleanly inside [0.14, 0.86]
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(0.01, maxX - minX, maxY - minY);
  const scale = 0.72 / span;
  const wScaled = (maxX - minX) * scale;
  const hScaled = (maxY - minY) * scale;
  const offX = (1 - wScaled) * 0.5;
  const offY = (1 - hScaled) * 0.5;

  return raw.map((p) => ({
    x: Number(((p.x - minX) * scale + offX).toFixed(4)),
    y: Number(((p.y - minY) * scale + offY).toFixed(4)),
  }));
}

export function getUtcDateStr(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function getDayNumber(dateStr: string): number {
  const base = Date.parse('2026-12-01T00:00:00Z');
  const cur = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(cur)) return 1;
  return Math.max(1, Math.floor((cur - base) / 86400000) + 1);
}

export function getLastNDates(n: number, fromDate = new Date()): string[] {
  const out: string[] = [];
  const baseMs = Date.UTC(
    fromDate.getUTCFullYear(),
    fromDate.getUTCMonth(),
    fromDate.getUTCDate()
  );
  for (let i = 0; i < n; i++) {
    const dt = new Date(baseMs - i * 86400000);
    out.push(getUtcDateStr(dt));
  }
  return out;
}

const DAILY_TARGETS = [50, 50, 40, 30, 25];
const DAILY_TITLES = [
  'Warmup Halves',
  'Skewed Symmetry',
  '40 / 60 Balance',
  '30 / 70 Wedge',
  '25 / 75 Razor Cut',
];

export function generateDailySet(dateStr: string): SlicePuzzle[] {
  const rand = mulberry32(hashString(`DailySlice:${dateStr}`));
  return DAILY_TARGETS.map((target, idx) => {
    const sides = 4 + Math.floor(rand() * 4); // 4..7 sides
    const pal = PALETTES[idx % PALETTES.length];
    return {
      round: idx + 1,
      title: DAILY_TITLES[idx],
      targetSmallerPct: target,
      polygon: generateConvexPolygon(rand, sides),
      fillColor: pal.fill,
      strokeColor: pal.stroke,
    };
  });
}

export function generatePracticePuzzle(seed: number): SlicePuzzle {
  const rand = mulberry32(seed);
  const targets = [50, 45, 40, 33, 30, 25];
  const target = targets[Math.floor(rand() * targets.length)];
  const sides = 4 + Math.floor(rand() * 5);
  const pal = PALETTES[Math.floor(rand() * PALETTES.length)];
  return {
    round: 1,
    title: `Practice ${target}/${100 - target} Cut`,
    targetSmallerPct: target,
    polygon: generateConvexPolygon(rand, sides),
    fillColor: pal.fill,
    strokeColor: pal.stroke,
  };
}
