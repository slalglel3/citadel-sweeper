import type { DifficultyId, GameMode, PlayerStats, UserPreferences } from './types';

const PREFS_KEY = 'citadel_sweeper_prefs_v1';
const STATS_KEY = 'citadel_sweeper_stats_v1';

export const DEFAULT_PREFS: UserPreferences = {
  difficulty: 'outpost',
  mode: 'paladin',
  soundEnabled: true,
  hapticsEnabled: true,
  allowQuestionMark: false,
};

export const DEFAULT_STATS: PlayerStats = {
  byKey: {},
  currentStreak: 0,
  bestStreak: 0,
};

export function statsKey(difficulty: DifficultyId, mode: GameMode): string {
  return `${difficulty}:${mode}`;
}

export function loadPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      difficulty:
        parsed.difficulty === 'outpost' ||
        parsed.difficulty === 'keep' ||
        parsed.difficulty === 'crypt' ||
        parsed.difficulty === 'sanctum'
          ? parsed.difficulty
          : DEFAULT_PREFS.difficulty,
      mode: parsed.mode === 'classic' || parsed.mode === 'paladin' ? parsed.mode : DEFAULT_PREFS.mode,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_PREFS.soundEnabled,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : DEFAULT_PREFS.hapticsEnabled,
      allowQuestionMark:
        typeof parsed.allowQuestionMark === 'boolean'
          ? parsed.allowQuestionMark
          : DEFAULT_PREFS.allowQuestionMark,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { byKey: {}, currentStreak: 0, bestStreak: 0 };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      byKey: parsed.byKey && typeof parsed.byKey === 'object' ? parsed.byKey : {},
      currentStreak: typeof parsed.currentStreak === 'number' ? parsed.currentStreak : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return { byKey: {}, currentStreak: 0, bestStreak: 0 };
  }
}

export function saveStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordOutcome(
  stats: PlayerStats,
  difficulty: DifficultyId,
  mode: GameMode,
  won: boolean,
  elapsedSeconds: number,
): { nextStats: PlayerStats; isNewBest: boolean } {
  const key = statsKey(difficulty, mode);
  const existing = stats.byKey[key] ?? { played: 0, won: 0, bestTime: null };
  const isNewBest = won && (existing.bestTime === null || elapsedSeconds < existing.bestTime);

  const nextEntry = {
    played: existing.played + 1,
    won: existing.won + (won ? 1 : 0),
    bestTime: isNewBest ? elapsedSeconds : existing.bestTime,
  };

  const currentStreak = won ? stats.currentStreak + 1 : 0;
  const bestStreak = Math.max(stats.bestStreak, currentStreak);

  return {
    nextStats: {
      byKey: { ...stats.byKey, [key]: nextEntry },
      currentStreak,
      bestStreak,
    },
    isNewBest,
  };
}
