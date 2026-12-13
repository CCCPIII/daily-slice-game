import type { SliceScore } from './geometry';

const STATS_KEY = 'dailyslice_stats_v1';

export interface DailyCompletion {
  dateStr: string;
  dayNumber: number;
  avgAccuracy: number;
  scores: SliceScore[];
}

export interface SliceStats {
  gamesPlayed: number;
  streak: number;
  lastCompletedDate: string | null;
  bestAvg: number;
  completedByDate: Record<string, DailyCompletion>;
}

const DEFAULT_STATS: SliceStats = {
  gamesPlayed: 0,
  streak: 0,
  lastCompletedDate: null,
  bestAvg: 0,
  completedByDate: {},
};

export function loadSliceStats(): SliceStats {
  if (typeof window === 'undefined') return DEFAULT_STATS;
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as SliceStats;
    return parsed && typeof parsed.gamesPlayed === 'number' ? parsed : DEFAULT_STATS;
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveDailyCompletion(completion: DailyCompletion): SliceStats {
  const prev = loadSliceStats();
  const alreadyDone = Boolean(prev.completedByDate[completion.dateStr]);

  let nextStreak = prev.streak;
  if (!alreadyDone) {
    if (prev.lastCompletedDate) {
      const prevMs = Date.parse(`${prev.lastCompletedDate}T00:00:00Z`);
      const curMs = Date.parse(`${completion.dateStr}T00:00:00Z`);
      const diffDays = Math.round((curMs - prevMs) / 86400000);
      nextStreak = diffDays === 1 ? prev.streak + 1 : 1;
    } else {
      nextStreak = 1;
    }
  }

  const next: SliceStats = {
    gamesPlayed: alreadyDone ? prev.gamesPlayed : prev.gamesPlayed + 1,
    streak: nextStreak,
    lastCompletedDate: completion.dateStr,
    bestAvg: Math.max(prev.bestAvg, completion.avgAccuracy),
    completedByDate: {
      ...prev.completedByDate,
      [completion.dateStr]: completion,
    },
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function buildShareSummary(
  dayNumber: number,
  avgAccuracy: number,
  scores: SliceScore[],
  siteUrl = 'https://daily-slice-game.pages.dev'
): string {
  const emojis = scores.map((s) => s.emoji).join('');
  const detail = scores
    .map((s, i) => `R${i + 1}: ${s.smallerPct}%/${s.largerPct}% (${s.accuracy}%)`)
    .join(' | ');
  return `DailySlice #${dayNumber} — ${avgAccuracy.toFixed(1)}% Avg\n${emojis}\n${detail}\n${siteUrl}`;
}
