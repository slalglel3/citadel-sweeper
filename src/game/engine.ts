import type {
  Cell,
  DifficultyConfig,
  DifficultyId,
  GameMode,
  GameState,
} from './types';

export const DIFFICULTIES: readonly DifficultyConfig[] = [
  {
    id: 'outpost',
    name: '마을 초소',
    subtitle: '8 × 10 · 지뢰 10개',
    rows: 10,
    cols: 8,
    mines: 10,
    tier: '초급',
  },
  {
    id: 'keep',
    name: '기사단 성채',
    subtitle: '9 × 13 · 지뢰 20개',
    rows: 13,
    cols: 9,
    mines: 20,
    tier: '중급',
  },
  {
    id: 'crypt',
    name: '용의 지하성',
    subtitle: '10 × 15 · 지뢰 32개',
    rows: 15,
    cols: 10,
    mines: 32,
    tier: '고급',
  },
  {
    id: 'sanctum',
    name: '마왕의 심연',
    subtitle: '10 × 16 · 지뢰 42개',
    rows: 16,
    cols: 10,
    mines: 42,
    tier: '전설',
  },
] as const;

export function getDifficulty(id: DifficultyId): DifficultyConfig {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export const LONG_PRESS_MS = 280;

/**
 * Determines whether pointer drift during a hold should cancel long-press flagging.
 * Uses radial distance scaled to cell size so natural thumb flattening on small tiles
 * does not accidentally cancel a flag gesture.
 */
export function shouldCancelLongPress(
  dx: number,
  dy: number,
  cellPx: number,
): boolean {
  const dist = Math.hypot(dx, dy);
  const maxRadius = Math.max(24, cellPx * 0.72);
  return dist > maxRadius;
}

export function getNeighbors(
  rows: number,
  cols: number,
  row: number,
  col: number,
): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        result.push([nr, nc]);
      }
    }
  }
  return result;
}

function createEmptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      adjacentMines: 0,
      state: 'hidden' as const,
      exploded: false,
      shieldDefused: false,
      wrongFlag: false,
      revealWave: 0,
    })),
  );
}

function cloneBoard(board: Cell[][]): Cell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

export function createGameState(
  difficulty: DifficultyConfig,
  mode: GameMode = 'paladin',
): GameState {
  const totalCells = difficulty.rows * difficulty.cols;
  if (difficulty.mines < 1 || difficulty.mines >= totalCells) {
    throw new Error(`Invalid mine count: ${difficulty.mines} for ${difficulty.rows}x${difficulty.cols}`);
  }
  return {
    difficulty,
    mode,
    phase: 'ready',
    board: createEmptyBoard(difficulty.rows, difficulty.cols),
    minesPlaced: false,
    minesRemaining: difficulty.mines,
    revealedSafeCount: 0,
    totalSafeCount: totalCells - difficulty.mines,
    shieldsRemaining: mode === 'paladin' ? 1 : 0,
    shieldsUsed: 0,
    elapsedSeconds: 0,
    lastClearedCount: 0,
    lastShieldTriggered: false,
    changed: false,
  };
}

/**
 * Places mines ensuring the first clicked cell and (when space permits) its 8 neighbors
 * are completely mine-free so the opening move always triggers a satisfying cascade.
 */
export function placeMines(
  board: Cell[][],
  mineCount: number,
  safeRow: number,
  safeCol: number,
  rng: () => number = Math.random,
): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const next = cloneBoard(board);

  const safeZone = new Set<string>();
  safeZone.add(`${safeRow},${safeCol}`);
  const safeNeighbors = getNeighbors(rows, cols, safeRow, safeCol);
  const totalCells = rows * cols;
  if (totalCells - (1 + safeNeighbors.length) >= mineCount) {
    for (const [nr, nc] of safeNeighbors) {
      safeZone.add(`${nr},${nc}`);
    }
  }

  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!safeZone.has(`${r},${c}`)) {
        candidates.push([r, c]);
      }
    }
  }

  // Fisher-Yates shuffle for uniform unbiased placement
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const actualMines = Math.min(mineCount, candidates.length);
  for (let i = 0; i < actualMines; i++) {
    const [r, c] = candidates[i];
    next[r][c].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) {
        next[r][c].adjacentMines = 0;
        continue;
      }
      let count = 0;
      for (const [nr, nc] of getNeighbors(rows, cols, r, c)) {
        if (next[nr][nc].isMine) count++;
      }
      next[r][c].adjacentMines = count;
    }
  }

  return next;
}

function finalizeDefeat(board: Cell[][]): void {
  for (const row of board) {
    for (const cell of row) {
      if (cell.isMine && cell.state === 'hidden') {
        cell.state = 'revealed';
      } else if (cell.isMine && cell.state === 'question') {
        cell.state = 'revealed';
      } else if (!cell.isMine && cell.state === 'flagged') {
        cell.wrongFlag = true;
      }
    }
  }
}

function finalizeVictory(board: Cell[][]): void {
  for (const row of board) {
    for (const cell of row) {
      if (cell.isMine && cell.state !== 'flagged') {
        cell.state = 'flagged';
      }
    }
  }
}

function countFlags(board: Cell[][]): number {
  let count = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell.state === 'flagged') count++;
    }
  }
  return count;
}

function countRevealedSafe(board: Cell[][]): number {
  let count = 0;
  for (const row of board) {
    for (const cell of row) {
      if (!cell.isMine && cell.state === 'revealed') count++;
    }
  }
  return count;
}

/**
 * Flood-fills starting from (startRow, startCol), returning number of newly revealed safe cells.
 */
function floodReveal(
  board: Cell[][],
  startRow: number,
  startCol: number,
): number {
  const rows = board.length;
  const cols = board[0].length;
  const queue: Array<[number, number, number]> = [[startRow, startCol, 0]];
  let cleared = 0;

  while (queue.length > 0) {
    const [r, c, wave] = queue.shift()!;
    const cell = board[r][c];
    if (cell.state !== 'hidden' && cell.state !== 'question') continue;
    if (cell.isMine) continue;

    cell.state = 'revealed';
    cell.revealWave = Math.min(wave, 8);
    cleared++;

    if (cell.adjacentMines === 0) {
      for (const [nr, nc] of getNeighbors(rows, cols, r, c)) {
        const neighbor = board[nr][nc];
        if (!neighbor.isMine && (neighbor.state === 'hidden' || neighbor.state === 'question')) {
          queue.push([nr, nc, wave + 1]);
        }
      }
    }
  }

  return cleared;
}

/**
 * Reveals a cell (handles first-click placement, flood-fill, Paladin Shield, victory, defeat).
 */
export function revealCell(
  prev: GameState,
  row: number,
  col: number,
  rng: () => number = Math.random,
): GameState {
  if (prev.phase === 'won' || prev.phase === 'lost') {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const rows = prev.difficulty.rows;
  const cols = prev.difficulty.cols;
  if (row < 0 || row >= rows || col < 0 || col >= cols) {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const targetPrev = prev.board[row][col];
  if (targetPrev.state === 'revealed' || targetPrev.state === 'flagged') {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  let board: Cell[][];
  let minesPlaced = prev.minesPlaced;
  let phase: GameState['phase'] = prev.phase;

  if (!minesPlaced) {
    board = placeMines(prev.board, prev.difficulty.mines, row, col, rng);
    minesPlaced = true;
    phase = 'playing';
  } else {
    board = cloneBoard(prev.board);
  }

  const target = board[row][col];
  let shieldsRemaining = prev.shieldsRemaining;
  let shieldsUsed = prev.shieldsUsed;
  let lastShieldTriggered = false;
  let lastClearedCount = 0;

  if (target.isMine) {
    if (shieldsRemaining > 0) {
      // Paladin Shield intercepts the trap and cleanly plants a warded flag on it.
      target.state = 'flagged';
      target.shieldDefused = true;
      shieldsRemaining--;
      shieldsUsed++;
      lastShieldTriggered = true;
    } else {
      target.exploded = true;
      target.state = 'revealed';
      finalizeDefeat(board);
      phase = 'lost';
    }
  } else {
    lastClearedCount = floodReveal(board, row, col);
  }

  const revealedSafeCount = countRevealedSafe(board);
  if (phase === 'playing' && revealedSafeCount >= prev.totalSafeCount) {
    phase = 'won';
    finalizeVictory(board);
  }

  const minesRemaining = prev.difficulty.mines - countFlags(board);

  return {
    ...prev,
    board,
    minesPlaced,
    phase,
    minesRemaining,
    revealedSafeCount,
    shieldsRemaining,
    shieldsUsed,
    lastClearedCount,
    lastShieldTriggered,
    changed: true,
  };
}

/**
 * Cycles a hidden cell's marker: hidden -> flagged -> (question) -> hidden.
 */
export function toggleFlag(
  prev: GameState,
  row: number,
  col: number,
  allowQuestionMark: boolean = false,
): GameState {
  if (prev.phase === 'won' || prev.phase === 'lost') {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const rows = prev.difficulty.rows;
  const cols = prev.difficulty.cols;
  if (row < 0 || row >= rows || col < 0 || col >= cols) {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const targetPrev = prev.board[row][col];
  if (targetPrev.state === 'revealed') {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const board = cloneBoard(prev.board);
  const cell = board[row][col];

  if (cell.state === 'hidden') {
    cell.state = 'flagged';
  } else if (cell.state === 'flagged') {
    cell.state = allowQuestionMark ? 'question' : 'hidden';
  } else {
    cell.state = 'hidden';
  }

  const minesRemaining = prev.difficulty.mines - countFlags(board);

  return {
    ...prev,
    board,
    minesRemaining,
    lastClearedCount: 0,
    lastShieldTriggered: false,
    changed: true,
  };
}

/**
 * Chords a revealed numbered cell: when adjacent flagged cells equal adjacentMines,
 * reveals all remaining hidden/question neighbors simultaneously.
 */
export function chordCell(
  prev: GameState,
  row: number,
  col: number,
): GameState {
  if (prev.phase !== 'playing') {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const rows = prev.difficulty.rows;
  const cols = prev.difficulty.cols;
  if (row < 0 || row >= rows || col < 0 || col >= cols) {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const origin = prev.board[row][col];
  if (origin.state !== 'revealed' || origin.adjacentMines === 0) {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const neighbors = getNeighbors(rows, cols, row, col);
  let flagCount = 0;
  const targets: Array<[number, number]> = [];
  for (const [nr, nc] of neighbors) {
    const nCell = prev.board[nr][nc];
    if (nCell.state === 'flagged') flagCount++;
    else if (nCell.state === 'hidden' || nCell.state === 'question') targets.push([nr, nc]);
  }

  if (flagCount !== origin.adjacentMines || targets.length === 0) {
    return { ...prev, changed: false, lastClearedCount: 0, lastShieldTriggered: false };
  }

  const board = cloneBoard(prev.board);
  let phase: GameState['phase'] = prev.phase;
  let shieldsRemaining = prev.shieldsRemaining;
  let shieldsUsed = prev.shieldsUsed;
  let lastShieldTriggered = false;
  let lastClearedCount = 0;
  let explodedAny = false;

  for (const [nr, nc] of targets) {
    const cell = board[nr][nc];
    if (cell.state !== 'hidden' && cell.state !== 'question') continue;

    if (cell.isMine) {
      if (shieldsRemaining > 0) {
        cell.state = 'flagged';
        cell.shieldDefused = true;
        shieldsRemaining--;
        shieldsUsed++;
        lastShieldTriggered = true;
      } else {
        cell.exploded = true;
        cell.state = 'revealed';
        explodedAny = true;
      }
    } else {
      lastClearedCount += floodReveal(board, nr, nc);
    }
  }

  if (explodedAny) {
    finalizeDefeat(board);
    phase = 'lost';
  } else {
    const revealedSafeCount = countRevealedSafe(board);
    if (revealedSafeCount >= prev.totalSafeCount) {
      phase = 'won';
      finalizeVictory(board);
    }
  }

  const revealedSafeCount = countRevealedSafe(board);
  const minesRemaining = prev.difficulty.mines - countFlags(board);

  return {
    ...prev,
    board,
    phase,
    minesRemaining,
    revealedSafeCount,
    shieldsRemaining,
    shieldsUsed,
    lastClearedCount,
    lastShieldTriggered,
    changed: true,
  };
}
