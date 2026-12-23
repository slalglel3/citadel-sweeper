export type DifficultyId = 'outpost' | 'keep' | 'crypt' | 'sanctum';

export type GameMode = 'classic' | 'paladin';

export type CellState = 'hidden' | 'revealed' | 'flagged' | 'question';

export type GamePhase = 'ready' | 'playing' | 'won' | 'lost';

export type ToolMode = 'reveal' | 'flag';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  subtitle: string;
  rows: number;
  cols: number;
  mines: number;
  tier: string;
}

export interface Cell {
  row: number;
  col: number;
  isMine: boolean;
  adjacentMines: number;
  state: CellState;
  /** True when the player clicked this mine and caused defeat. */
  exploded: boolean;
  /** True when the Paladin Shield absorbed and defused this mine. */
  shieldDefused: boolean;
  /** True when a flagged tile turned out to NOT be a mine on defeat. */
  wrongFlag: boolean;
  /** Wave depth from the revealing tap (for subtle stone ripple animations). */
  revealWave: number;
}

export interface GameState {
  difficulty: DifficultyConfig;
  mode: GameMode;
  phase: GamePhase;
  board: Cell[][];
  minesPlaced: boolean;
  minesRemaining: number;
  revealedSafeCount: number;
  totalSafeCount: number;
  shieldsRemaining: number;
  shieldsUsed: number;
  /** Elapsed seconds (driven by app timer during 'playing'). */
  elapsedSeconds: number;
  /** Count of cells cleared in the latest move (for audio/effects). */
  lastClearedCount: number;
  /** True if the latest move consumed a Paladin Shield. */
  lastShieldTriggered: boolean;
  /** True if the latest move changed anything on the board. */
  changed: boolean;
}

export interface StatsEntry {
  played: number;
  won: number;
  bestTime: number | null;
}

export interface PlayerStats {
  byKey: Record<string, StatsEntry>;
  currentStreak: number;
  bestStreak: number;
}

export interface UserPreferences {
  difficulty: DifficultyId;
  mode: GameMode;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  allowQuestionMark: boolean;
}
