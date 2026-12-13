import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  Flame,
  Infinity as InfinityIcon,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  generateDailySet,
  generatePracticePuzzle,
  getDayNumber,
  getLastNDates,
  getUtcDateStr,
  type SlicePuzzle,
} from '../lib/dailyPuzzles';
import {
  polygonArea,
  scoreSlice,
  splitPolygonByLine,
  type Point,
  type SliceScore,
  type SliceSplitResult,
} from '../lib/geometry';
import { playSliceSound } from '../lib/sound';
import {
  buildShareSummary,
  loadSliceStats,
  saveDailyCompletion,
  type SliceStats,
} from '../lib/stats';

export type GameMode = 'daily' | 'practice';

const VIEW_SIZE = 500;

function centroid(pts: Point[]): Point {
  if (pts.length === 0) return { x: 0.5, y: 0.5 };
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / pts.length, y: sy / pts.length };
}

function toSvgPts(pts: Point[]): string {
  return pts.map((p) => `${(p.x * VIEW_SIZE).toFixed(1)},${(p.y * VIEW_SIZE).toFixed(1)}`).join(' ');
}

export function SliceGame({ initialMode }: { initialMode: GameMode }) {
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-13');
  const [showArchive, setShowArchive] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [stats, setStats] = useState<SliceStats>(() => loadSliceStats());

  // Daily round progression
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [dailyScores, setDailyScores] = useState<SliceScore[]>([]);

  // Practice puzzle state
  const [practiceSeed, setPracticeSeed] = useState<number>(104729);
  const [practiceHistory, setPracticeHistory] = useState<SliceScore[]>([]);

  // Active cut state
  const [dragLine, setDragLine] = useState<{ a: Point; b: Point } | null>(null);
  const [cutOutcome, setCutOutcome] = useState<{
    split: SliceSplitResult;
    score: SliceScore;
    line: { a: Point; b: Point };
  } | null>(null);
  const [hintMsg, setHintMsg] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setSelectedDate(getUtcDateStr(new Date()));
    setStats(loadSliceStats());
  }, []);

  const dailySet = useMemo(() => generateDailySet(selectedDate), [selectedDate]);
  const dayNumber = useMemo(() => getDayNumber(selectedDate), [selectedDate]);
  const practicePuzzle = useMemo(() => generatePracticePuzzle(practiceSeed), [practiceSeed]);

  const activePuzzle: SlicePuzzle =
    mode === 'daily' ? dailySet[Math.min(roundIdx, dailySet.length - 1)] : practicePuzzle;

  const isDailyFinished = mode === 'daily' && dailyScores.length === 5;
  const archiveDates = useMemo(() => getLastNDates(14), []);

  const getNormPoint = (clientX: number, clientY: number): Point => {
    const el = svgRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const r = el.getBoundingClientRect();
    return {
      x: (clientX - r.left) / Math.max(1, r.width),
      y: (clientY - r.top) / Math.max(1, r.height),
    };
  };

  const commitLine = (a: Point, b: Point) => {
    if (cutOutcome || isDailyFinished) return;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.06) {
      setHintMsg('Drag across the full shape to slice it.');
      return;
    }
    const split = splitPolygonByLine(activePuzzle.polygon, a, b);
    if (!split.valid) {
      setHintMsg('Your line missed the polygon—slice straight through the shape.');
      return;
    }
    setHintMsg(null);
    const score = scoreSlice(split.leftPct, split.rightPct, activePuzzle.targetSmallerPct);
    setCutOutcome({ split, score, line: { a, b } });
    playSliceSound(score.accuracy, muted);

    if (mode === 'daily') {
      const nextScores = [...dailyScores, score];
      setDailyScores(nextScores);
      if (nextScores.length === 5) {
        const avg =
          nextScores.reduce((sum, s) => sum + s.accuracy, 0) / nextScores.length;
        const updated = saveDailyCompletion({
          dateStr: selectedDate,
          dayNumber,
          avgAccuracy: Number(avg.toFixed(1)),
          scores: nextScores,
        });
        setStats(updated);
      }
    } else {
      setPracticeHistory((prev) => [score, ...prev.slice(0, 9)]);
    }
  };

  const handleNext = () => {
    setCutOutcome(null);
    setHintMsg(null);
    if (mode === 'daily') {
      if (roundIdx < 4) setRoundIdx((r) => r + 1);
    } else {
      setPracticeSeed((s) => s + 7919);
    }
  };

  const handleRetryPractice = () => {
    setCutOutcome(null);
    setHintMsg(null);
  };

  const switchMode = (nextMode: GameMode) => {
    setMode(nextMode);
    setCutOutcome(null);
    setDragLine(null);
    setHintMsg(null);
    setCopiedShare(false);
  };

  const selectArchiveDate = (dateStr: string) => {
    setMode('daily');
    setSelectedDate(dateStr);
    setRoundIdx(0);
    setDailyScores([]);
    setCutOutcome(null);
    setShowArchive(false);
    setCopiedShare(false);
  };

  const dailyAvg =
    dailyScores.length > 0
      ? dailyScores.reduce((sum, s) => sum + s.accuracy, 0) / dailyScores.length
      : 0;

  // Compute drift offset vector for the two halves after cut
  const driftOffsets = useMemo(() => {
    if (!cutOutcome) return { left: { dx: 0, dy: 0 }, right: { dx: 0, dy: 0 } };
    const dx = cutOutcome.line.b.x - cutOutcome.line.a.x;
    const dy = cutOutcome.line.b.y - cutOutcome.line.a.y;
    const len = Math.max(1e-5, Math.hypot(dx, dy));
    // Normal pointing left of a->b
    const nx = -dy / len;
    const ny = dx / len;
    const cLeft = centroid(cutOutcome.split.leftPoly);
    const cRight = centroid(cutOutcome.split.rightPoly);
    const sign = (cLeft.x - cRight.x) * nx + (cLeft.y - cRight.y) * ny >= 0 ? 1 : -1;
    const sep = 14; // px in 500x500 viewBox
    return {
      left: { dx: nx * sign * sep, dy: ny * sign * sep },
      right: { dx: -nx * sign * sep, dy: -ny * sign * sep },
    };
  }, [cutOutcome]);

  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      {/* Top Controls Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('daily')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              mode === 'daily'
                ? 'bg-gray-900 text-white'
                : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Daily #{dayNumber}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('practice')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              mode === 'practice'
                ? 'bg-gray-900 text-white'
                : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <InfinityIcon className="h-3.5 w-3.5" />
            <span>Practice</span>
          </button>
          <button
            type="button"
            onClick={() => setShowArchive((s) => !s)}
            className="cursor-pointer rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            Archive (14d)
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <div className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-bold text-amber-900">
            <Flame className="h-3.5 w-3.5 text-amber-600" />
            <span>Streak: {stats.streak}</span>
          </div>
          <div className="tabular-nums hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-900">
            <Trophy className="h-3.5 w-3.5 text-emerald-600" />
            <span>Best: {stats.bestAvg > 0 ? `${stats.bestAvg.toFixed(1)}%` : '—'}</span>
          </div>
          <button
            type="button"
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={() => setMuted((m) => !m)}
            className="cursor-pointer rounded-lg border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-50"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Archive Drawer */}
      {showArchive && (
        <div className="mb-5 rounded-xl border border-stone-300 bg-white p-4 shadow-xs">
          <div className="mb-2 text-xs font-bold tracking-wider text-stone-500 uppercase">
            Play Past 14 Days (UTC)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {archiveDates.map((dt) => {
              const dn = getDayNumber(dt);
              const done = stats.completedByDate[dt];
              return (
                <button
                  key={dt}
                  type="button"
                  onClick={() => selectArchiveDate(dt)}
                  className={`tabular-nums cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                    dt === selectedDate && mode === 'daily'
                      ? 'border-[#E11D48] bg-rose-50 text-[#E11D48]'
                      : done
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  #{dn} {done ? `(${done.avgAccuracy}%)` : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Game Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left/Center Play Stage */}
        <div className="min-w-0 lg:col-span-7">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
            {/* Target Banner */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <div className="text-xs font-bold tracking-wider text-[#E11D48] uppercase">
                  {mode === 'daily'
                    ? `Daily #${dayNumber} • Round ${Math.min(roundIdx + 1, 5)} of 5`
                    : 'Endless Practice Mode'}
                </div>
                <h1 className="mt-0.5 text-xl font-extrabold text-gray-900 sm:text-2xl">
                  Slice into{' '}
                  <span className="tabular-nums text-[#E11D48]">
                    {activePuzzle.targetSmallerPct}% / {100 - activePuzzle.targetSmallerPct}%
                  </span>
                </h1>
              </div>

              {mode === 'daily' && (
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const sc = dailyScores[idx];
                    return (
                      <span
                        key={idx}
                        className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold ${
                          sc
                            ? sc.tier === 'bullseye' || sc.tier === 'sharp'
                              ? 'bg-emerald-100 text-emerald-800'
                              : sc.tier === 'clean'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-orange-100 text-orange-800'
                            : idx === roundIdx
                              ? 'border-2 border-gray-900 text-gray-900'
                              : 'bg-stone-100 text-stone-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Interactive SVG Cutting Board */}
            <div className="relative overflow-hidden rounded-xl border border-stone-200 bg-[#FAF8F4]">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
                onPointerDown={(e) => {
                  if (cutOutcome || isDailyFinished) return;
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                  const pt = getNormPoint(e.clientX, e.clientY);
                  setDragLine({ a: pt, b: pt });
                }}
                onPointerMove={(e) => {
                  if (!dragLine) return;
                  const pt = getNormPoint(e.clientX, e.clientY);
                  setDragLine((d) => (d ? { ...d, b: pt } : null));
                }}
                onPointerUp={(e) => {
                  if (!dragLine) return;
                  const pt = getNormPoint(e.clientX, e.clientY);
                  const start = dragLine.a;
                  setDragLine(null);
                  commitLine(start, pt);
                }}
                className={`block w-full h-auto max-h-[460px] select-none touch-none ${
                  cutOutcome || isDailyFinished ? 'cursor-default' : 'cursor-crosshair'
                }`}
                role="img"
                aria-label="DailySlice cutting board"
              >
                {/* Subtle blueprint grid */}
                <defs>
                  <pattern id="grid25" width="25" height="25" patternUnits="userSpaceOnUse">
                    <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#E7E5E4" strokeWidth="0.8" />
                  </pattern>
                </defs>
                <rect width={VIEW_SIZE} height={VIEW_SIZE} fill="url(#grid25)" />

                {!cutOutcome ? (
                  <polygon
                    points={toSvgPts(activePuzzle.polygon)}
                    fill={activePuzzle.fillColor}
                    stroke={activePuzzle.strokeColor}
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                ) : (
                  <>
                    <g
                      transform={`translate(${driftOffsets.left.dx.toFixed(1)}, ${driftOffsets.left.dy.toFixed(1)})`}
                    >
                      <polygon
                        points={toSvgPts(cutOutcome.split.leftPoly)}
                        fill="#FFE4E6"
                        stroke="#E11D48"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                      />
                      {polygonArea(cutOutcome.split.leftPoly) > 0.01 && (
                        <text
                          x={centroid(cutOutcome.split.leftPoly).x * VIEW_SIZE}
                          y={centroid(cutOutcome.split.leftPoly).y * VIEW_SIZE}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="24"
                          fontWeight="800"
                          fill="#9F1239"
                        >
                          {cutOutcome.split.leftPct.toFixed(1)}%
                        </text>
                      )}
                    </g>

                    <g
                      transform={`translate(${driftOffsets.right.dx.toFixed(1)}, ${driftOffsets.right.dy.toFixed(1)})`}
                    >
                      <polygon
                        points={toSvgPts(cutOutcome.split.rightPoly)}
                        fill="#E0F2FE"
                        stroke="#0284C7"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                      />
                      {polygonArea(cutOutcome.split.rightPoly) > 0.01 && (
                        <text
                          x={centroid(cutOutcome.split.rightPoly).x * VIEW_SIZE}
                          y={centroid(cutOutcome.split.rightPoly).y * VIEW_SIZE}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="24"
                          fontWeight="800"
                          fill="#075985"
                        >
                          {cutOutcome.split.rightPct.toFixed(1)}%
                        </text>
                      )}
                    </g>
                  </>
                )}

                {/* Active drag laser line */}
                {dragLine && (
                  <>
                    <line
                      x1={dragLine.a.x * VIEW_SIZE}
                      y1={dragLine.a.y * VIEW_SIZE}
                      x2={dragLine.b.x * VIEW_SIZE}
                      y2={dragLine.b.y * VIEW_SIZE}
                      stroke="#E11D48"
                      strokeWidth="3.5"
                      strokeDasharray="8 6"
                    />
                    <circle
                      cx={dragLine.a.x * VIEW_SIZE}
                      cy={dragLine.a.y * VIEW_SIZE}
                      r="6"
                      fill="#E11D48"
                    />
                    <circle
                      cx={dragLine.b.x * VIEW_SIZE}
                      cy={dragLine.b.y * VIEW_SIZE}
                      r="6"
                      fill="#E11D48"
                    />
                  </>
                )}
              </svg>
            </div>

            {hintMsg && (
              <p className="mt-3 text-center text-xs font-semibold text-[#E11D48]">{hintMsg}</p>
            )}

            {!cutOutcome && !isDailyFinished && (
              <p className="mt-3 text-center text-xs text-stone-500">
                Drag across the shape in one smooth stroke to slice it. Target:{' '}
                <strong>
                  {activePuzzle.targetSmallerPct}% / {100 - activePuzzle.targetSmallerPct}%
                </strong>
                .
              </p>
            )}

            {/* Cut Result Action Strip */}
            {cutOutcome && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FAF8F4] p-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-gray-900">
                      {cutOutcome.score.label}
                    </span>
                    <span className="tabular-nums rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      {cutOutcome.score.accuracy}% Accuracy
                    </span>
                  </div>
                  <div className="tabular-nums mt-0.5 text-xs text-stone-600">
                    Your cut: {cutOutcome.score.smallerPct}% / {cutOutcome.score.largerPct}% (off by{' '}
                    {cutOutcome.score.errorPct}%)
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {mode === 'practice' && (
                    <button
                      type="button"
                      onClick={handleRetryPractice}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry Shape</span>
                    </button>
                  )}
                  {(mode === 'practice' || roundIdx < 4) && (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
                    >
                      <span>{mode === 'daily' ? 'Next Cut' : 'New Shape'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Panel: Daily Summary / Practice Scoreboard */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          {mode === 'daily' ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-gray-900">
                  Daily #{dayNumber} Scorecard
                </h2>
                <span className="tabular-nums text-xs font-bold text-stone-500">
                  {selectedDate}
                </span>
              </div>

              <div className="space-y-2">
                {dailySet.map((p, idx) => {
                  const sc = dailyScores[idx];
                  return (
                    <div
                      key={p.round}
                      className="flex items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-gray-900">
                          R{p.round}: {p.targetSmallerPct}/{100 - p.targetSmallerPct}
                        </span>
                        <span className="ml-2 text-stone-500">{p.title}</span>
                      </div>
                      {sc ? (
                        <span className="tabular-nums font-bold text-emerald-700">
                          {sc.emoji} {sc.smallerPct}% / {sc.largerPct}% ({sc.accuracy}%)
                        </span>
                      ) : (
                        <span className="text-stone-400">
                          {idx === roundIdx ? 'Active' : 'Pending'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {isDailyFinished && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-950">
                      <Sparkles className="h-4 w-4 text-emerald-700" />
                      <span>Daily Complete!</span>
                    </div>
                    <span className="tabular-nums text-lg font-extrabold text-emerald-800">
                      {dailyAvg.toFixed(1)}% Avg
                    </span>
                  </div>
                  <div className="text-lg tracking-widest">
                    {dailyScores.map((s) => s.emoji).join(' ')}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const txt = buildShareSummary(dayNumber, dailyAvg, dailyScores);
                      try {
                        await navigator.clipboard.writeText(txt);
                        setCopiedShare(true);
                        setTimeout(() => setCopiedShare(false), 3000);
                      } catch {
                        // ignore clipboard errors
                      }
                    }}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-gray-800"
                  >
                    {copiedShare ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedShare ? 'Copied Emoji Score!' : 'Copy Shareable Result'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-gray-900">Recent Practice Cuts</h2>
              {practiceHistory.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Make your first slice to track accuracy here. Practice cuts don’t affect your
                  daily streak.
                </p>
              ) : (
                <div className="space-y-2">
                  {practiceHistory.map((sc, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3 py-2 text-xs"
                    >
                      <span className="tabular-nums font-bold text-gray-800">
                        {sc.emoji} Target {sc.targetSmallerPct}/{100 - sc.targetSmallerPct}
                      </span>
                      <span className="tabular-nums font-semibold text-stone-700">
                        {sc.smallerPct}% / {sc.largerPct}% ({sc.accuracy}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Rules Card */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm text-xs leading-relaxed text-stone-600 space-y-2">
            <h2 className="text-sm font-extrabold text-gray-900">How Scoring Works</h2>
            <p>
              • <strong>Bullseye (🟩):</strong> Within 0.5% of the exact target split.
            </p>
            <p>
              • <strong>Razor Sharp (🟩):</strong> Within 1.8% of the target split.
            </p>
            <p>
              • <strong>Close Cut (🟨):</strong> Within 4.5% of the target split.
            </p>
            <p className="pt-1 text-stone-500">
              All 5 daily shapes are mathematically identical for every player worldwide on a given
              UTC date—zero server needed.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
