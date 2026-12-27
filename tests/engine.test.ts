import { describe, expect, it } from 'vitest';
import {
  chordCell,
  createGameState,
  getDifficulty,
  getNeighbors,
  revealCell,
  shouldCancelLongPress,
  toggleFlag,
} from '../src/game/engine';
import { DEFAULT_STATS, recordOutcome, statsKey } from '../src/game/storage';

function deterministicRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function countMines(board: ReturnType<typeof createGameState>['board']): number {
  return board.flat().filter((c) => c.isMine).length;
}

describe('Citadel Sweeper engine', () => {
  it('places exact mine count and protects the first-click 3x3 zone', () => {
    const diff = getDifficulty('outpost');
    const initial = createGameState(diff, 'classic');
    const after = revealCell(initial, 4, 3, deterministicRng(7));

    expect(after.minesPlaced).toBe(true);
    expect(after.phase).toBe('playing');
    expect(countMines(after.board)).toBe(diff.mines);

    expect(after.board[4][3].isMine).toBe(false);
    expect(after.board[4][3].adjacentMines).toBe(0);
    expect(after.board[4][3].state).toBe('revealed');
    for (const [nr, nc] of getNeighbors(diff.rows, diff.cols, 4, 3)) {
      expect(after.board[nr][nc].isMine).toBe(false);
      expect(after.board[nr][nc].state).toBe('revealed');
    }
    expect(after.lastClearedCount).toBeGreaterThanOrEqual(9);
  });

  it('cycles flags and optional question marks correctly without changing revealed cells', () => {
    const diff = getDifficulty('outpost');
    const s0 = createGameState(diff, 'classic');
    const s1 = toggleFlag(s0, 0, 0, false);
    expect(s1.board[0][0].state).toBe('flagged');
    expect(s1.minesRemaining).toBe(diff.mines - 1);

    const s2 = toggleFlag(s1, 0, 0, false);
    expect(s2.board[0][0].state).toBe('hidden');
    expect(s2.minesRemaining).toBe(diff.mines);

    const q1 = toggleFlag(s0, 1, 1, true);
    const q2 = toggleFlag(q1, 1, 1, true);
    const q3 = toggleFlag(q2, 1, 1, true);
    expect(q1.board[1][1].state).toBe('flagged');
    expect(q2.board[1][1].state).toBe('question');
    expect(q3.board[1][1].state).toBe('hidden');

    // Flagged cell cannot be accidentally revealed
    const blocked = revealCell(s1, 0, 0, deterministicRng(1));
    expect(blocked.changed).toBe(false);
    expect(blocked.board[0][0].state).toBe('flagged');

    // Revealed cell cannot be flagged
    const opened = revealCell(s0, 3, 3, deterministicRng(1));
    const flagRevealed = toggleFlag(opened, 3, 3, true);
    expect(flagRevealed.changed).toBe(false);
  });

  it('handles classic defeat and reveals remaining mines & wrong flags', () => {
    const diff = getDifficulty('outpost');
    let state = revealCell(createGameState(diff, 'classic'), 4, 4, deterministicRng(99));

    const mine = state.board.flat().find((c) => c.isMine)!;
    const safeHidden = state.board.flat().find((c) => !c.isMine && c.state === 'hidden')!;

    state = toggleFlag(state, safeHidden.row, safeHidden.col, false);
    const lost = revealCell(state, mine.row, mine.col);

    expect(lost.phase).toBe('lost');
    expect(lost.board[mine.row][mine.col].exploded).toBe(true);
    expect(lost.board[safeHidden.row][safeHidden.col].wrongFlag).toBe(true);
    expect(lost.board.flat().filter((c) => c.isMine && c.state === 'revealed').length).toBe(
      diff.mines,
    );

    // No moves allowed after defeat
    const afterLoss = revealCell(lost, 0, 0);
    expect(afterLoss.changed).toBe(false);
  });

  it('uses Paladin shield to absorb the first mine hit and defeats on the second', () => {
    const diff = getDifficulty('outpost');
    let state = revealCell(createGameState(diff, 'paladin'), 4, 4, deterministicRng(12));
    expect(state.shieldsRemaining).toBe(1);

    const mines = state.board.flat().filter((c) => c.isMine);
    const saved = revealCell(state, mines[0].row, mines[0].col);

    expect(saved.phase).toBe('playing');
    expect(saved.lastShieldTriggered).toBe(true);
    expect(saved.shieldsRemaining).toBe(0);
    expect(saved.shieldsUsed).toBe(1);
    expect(saved.board[mines[0].row][mines[0].col].shieldDefused).toBe(true);
    expect(saved.board[mines[0].row][mines[0].col].state).toBe('flagged');

    const lost = revealCell(saved, mines[1].row, mines[1].col);
    expect(lost.phase).toBe('lost');
    expect(lost.board[mines[1].row][mines[1].col].exploded).toBe(true);
  });

  it('chords adjacent cells when flag count matches adjacentMines', () => {
    const diff = getDifficulty('outpost');
    let state = revealCell(createGameState(diff, 'classic'), 5, 4, deterministicRng(5));

    // Find a revealed numbered cell whose adjacent mines are still hidden
    const frontier = state.board
      .flat()
      .find((c) => c.state === 'revealed' && c.adjacentMines > 0)!;

    for (const [nr, nc] of getNeighbors(diff.rows, diff.cols, frontier.row, frontier.col)) {
      if (state.board[nr][nc].isMine && state.board[nr][nc].state !== 'flagged') {
        state = toggleFlag(state, nr, nc, false);
      }
    }

    const chorded = chordCell(state, frontier.row, frontier.col);
    expect(chorded.changed).toBe(true);
    expect(chorded.phase).not.toBe('lost');
    for (const [nr, nc] of getNeighbors(diff.rows, diff.cols, frontier.row, frontier.col)) {
      if (!chorded.board[nr][nc].isMine) {
        expect(chorded.board[nr][nc].state).toBe('revealed');
      }
    }
  });

  it('detects victory and auto-flags all remaining mines', () => {
    const diff = getDifficulty('outpost');
    let state = revealCell(createGameState(diff, 'classic'), 5, 4, deterministicRng(3));

    for (const cell of state.board.flat()) {
      if (!cell.isMine && state.board[cell.row][cell.col].state !== 'revealed') {
        state = revealCell(state, cell.row, cell.col);
      }
    }

    expect(state.phase).toBe('won');
    expect(state.revealedSafeCount).toBe(state.totalSafeCount);
    expect(state.minesRemaining).toBe(0);
    expect(state.board.flat().filter((c) => c.isMine && c.state === 'flagged').length).toBe(
      diff.mines,
    );
  });

  it('tracks best times and win streaks accurately', () => {
    const r1 = recordOutcome(DEFAULT_STATS, 'outpost', 'classic', true, 42);
    expect(r1.isNewBest).toBe(true);
    expect(r1.nextStats.currentStreak).toBe(1);
    expect(r1.nextStats.byKey[statsKey('outpost', 'classic')].bestTime).toBe(42);

    const r2 = recordOutcome(r1.nextStats, 'outpost', 'classic', true, 30);
    expect(r2.isNewBest).toBe(true);
    expect(r2.nextStats.currentStreak).toBe(2);
    expect(r2.nextStats.bestStreak).toBe(2);

    const r3 = recordOutcome(r2.nextStats, 'outpost', 'classic', false, 15);
    expect(r3.isNewBest).toBe(false);
    expect(r3.nextStats.currentStreak).toBe(0);
    expect(r3.nextStats.bestStreak).toBe(2);
    expect(r3.nextStats.byKey[statsKey('outpost', 'classic')].played).toBe(3);
    expect(r3.nextStats.byKey[statsKey('outpost', 'classic')].won).toBe(2);
    expect(r3.nextStats.byKey[statsKey('outpost', 'classic')].bestTime).toBe(30);
  });

  it('tolerates natural thumb wobble during long-press on mobile tiles', () => {
    // 33px compact tile: 16px diagonal thumb roll must NOT cancel long-press
    expect(shouldCancelLongPress(12, 11, 33)).toBe(false);
    // 41px large tile: 24px wobble must NOT cancel long-press
    expect(shouldCancelLongPress(18, 16, 41)).toBe(false);
    // Clear slide away (35px) SHOULD cancel long-press
    expect(shouldCancelLongPress(28, 22, 33)).toBe(true);
    expect(shouldCancelLongPress(34, 0, 41)).toBe(true);
  });
});
