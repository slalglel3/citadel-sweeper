import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import {
  HelpCircle,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Sparkles,
} from 'lucide-react';
import {
  CastleCrestIcon,
  CrestStatusIcon,
  FlagIcon,
  HourglassIcon,
  MineIcon,
  PickaxeIcon,
  QuestionRuneIcon,
  ShieldIcon,
  WrongCrossIcon,
} from './components/Icons';
import {
  chordCell,
  createGameState,
  DIFFICULTIES,
  getDifficulty,
  LONG_PRESS_MS,
  revealCell,
  shouldCancelLongPress,
  toggleFlag,
} from './game/engine';
import { sound, triggerHaptic } from './game/sound';
import {
  loadPrefs,
  loadStats,
  recordOutcome,
  savePrefs,
  saveStats,
  statsKey,
} from './game/storage';
import type {
  Cell,
  DifficultyId,
  GameMode,
  GameState,
  PlayerStats,
  ToolMode,
  UserPreferences,
} from './game/types';

type ActiveModal = 'settings' | 'stats' | 'help' | 'result' | 'exit' | null;

function formatTimer(seconds: number): string {
  const clamped = Math.min(Math.max(0, seconds), 999);
  return clamped.toString().padStart(3, '0');
}

function formatMines(count: number): string {
  if (count < 0) return `-${Math.min(Math.abs(count), 99).toString().padStart(2, '0')}`;
  return Math.min(count, 999).toString().padStart(3, '0');
}

export function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPrefs());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [game, setGame] = useState<GameState>(() =>
    createGameState(getDifficulty(prefs.difficulty), prefs.mode),
  );
  const [tool, setTool] = useState<ToolMode>('reveal');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'normal' | 'shield' } | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [shieldFlash, setShieldFlash] = useState(false);
  const [holdingKey, setHoldingKey] = useState<string | null>(null);

  // Dynamic responsive tile sizing so entire grid always fits cleanly inside phone viewport
  const boardViewportRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState<{ cellPx: number; gapPx: number }>({
    cellPx: 34,
    gapPx: 2,
  });

  // Gesture refs for crisp long-press flagging without double-firing click or contextmenu
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const lastPointerTypeRef = useRef<string>('touch');
  const pressOriginRef = useRef<{
    x: number;
    y: number;
    row: number;
    col: number;
    startedAt: number;
    pointerType: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const outcomeRecordedRef = useRef(false);
  const statsRef = useRef(stats);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  // Clean up pending gesture/toast timers on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Keep sound engine synced with preferences
  useEffect(() => {
    sound.setEnabled(prefs.soundEnabled);
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  const showToast = useCallback((msg: string, kind: 'normal' | 'shield' = 'normal') => {
    setToast({ msg, kind });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  // Measure board viewport & compute maximum comfortable cell size
  useEffect(() => {
    const el = boardViewportRef.current;
    if (!el) return;

    const recalc = () => {
      const rect = el.getBoundingClientRect();
      // Account for board-frame padding (12px) + border (4px) + grid padding (4px) = ~24px
      const availW = Math.max(180, rect.width - 24);
      const availH = Math.max(180, rect.height - 24);
      const cols = game.difficulty.cols;
      const rows = game.difficulty.rows;
      const gapPx = 2;

      const maxCellW = Math.floor((availW - gapPx * (cols - 1)) / cols);
      const maxCellH = Math.floor((availH - gapPx * (rows - 1)) / rows);
      const cellPx = Math.max(22, Math.min(48, Math.min(maxCellW, maxCellH)));
      setBoardSize({ cellPx, gapPx });
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    window.addEventListener('orientationchange', recalc);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', recalc);
    };
  }, [game.difficulty.cols, game.difficulty.rows]);

  // Game clock ticking only during active play
  useEffect(() => {
    if (game.phase !== 'playing') return;
    const id = window.setInterval(() => {
      setGame((prev) =>
        prev.phase === 'playing'
          ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }
          : prev,
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [game.phase]);

  // Record win/loss outcome once per game & trigger sound/haptics/modal
  useEffect(() => {
    if (game.phase !== 'won' && game.phase !== 'lost') return;
    if (outcomeRecordedRef.current) return;

    outcomeRecordedRef.current = true;
    const won = game.phase === 'won';
    const currentDiffId = game.difficulty.id;
    const currentMode = game.mode;
    const elapsed = game.elapsedSeconds;

    const result = recordOutcome(statsRef.current, currentDiffId, currentMode, won, elapsed);
    statsRef.current = result.nextStats;
    setStats(result.nextStats);
    setIsNewBest(result.isNewBest);

    if (won) {
      sound.playVictory();
      triggerHaptic([35, 50, 70], prefs.hapticsEnabled);
    } else {
      sound.playExplosion();
      triggerHaptic([120, 40, 180], prefs.hapticsEnabled);
      setIsShaking(true);
      window.setTimeout(() => setIsShaking(false), 450);
    }
  }, [game.phase, game.difficulty.id, game.mode, game.elapsedSeconds, prefs.hapticsEnabled]);

  // Open result modal cleanly after a brief dramatic beat on win/loss
  useEffect(() => {
    if (game.phase !== 'won' && game.phase !== 'lost') return;
    const delay = game.phase === 'won' ? 380 : 540;
    const modalTimer = window.setTimeout(() => {
      setActiveModal('result');
    }, delay);
    return () => window.clearTimeout(modalTimer);
  }, [game.phase]);

  // Android Hardware Back Button / Swipe Gesture Handler
  useEffect(() => {
    let handler: { remove: () => Promise<void> } | null = null;
    try {
      CapApp.addListener('backButton', () => {
        if (activeModal) {
          setActiveModal(null);
        } else {
          setActiveModal('exit');
        }
      })
        .then((h) => {
          handler = h;
        })
        .catch(() => {});
    } catch {
      // Browser environment fallback
    }
    return () => {
      if (handler && typeof handler.remove === 'function') {
        handler.remove().catch(() => {});
      }
    };
  }, [activeModal]);

  const startNewGame = useCallback(
    (nextDiffId: DifficultyId = prefs.difficulty, nextMode: GameMode = prefs.mode) => {
      outcomeRecordedRef.current = false;
      setIsNewBest(false);
      setShieldFlash(false);
      setIsShaking(false);
      setGame(createGameState(getDifficulty(nextDiffId), nextMode));
      setTool('reveal');
    },
    [prefs.difficulty, prefs.mode],
  );

  const handleSelectDifficulty = useCallback(
    (diffId: DifficultyId) => {
      sound.playClick();
      setPrefs((p) => ({ ...p, difficulty: diffId }));
      startNewGame(diffId, prefs.mode);
      setActiveModal(null);
    },
    [prefs.mode, startNewGame],
  );

  const handleSelectMode = useCallback(
    (mode: GameMode) => {
      sound.playClick();
      setPrefs((p) => ({ ...p, mode }));
      startNewGame(prefs.difficulty, mode);
    },
    [prefs.difficulty, startNewGame],
  );

  const applyRevealFeedback = useCallback(
    (next: GameState) => {
      if (!next.changed) return;
      if (next.lastShieldTriggered) {
        sound.playShieldDeflect();
        triggerHaptic([35, 30, 60], prefs.hapticsEnabled);
        setShieldFlash(true);
        window.setTimeout(() => setShieldFlash(false), 750);
        showToast('수호의 방패가 화약을 막아냈습니다!', 'shield');
      } else if (next.phase !== 'lost') {
        sound.playReveal(next.lastClearedCount);
        triggerHaptic(next.lastClearedCount >= 6 ? 18 : 10, prefs.hapticsEnabled);
      }
    },
    [prefs.hapticsEnabled, showToast],
  );

  const handleFlagAction = useCallback(
    (row: number, col: number) => {
      setGame((prev) => {
        const beforeState = prev.board[row]?.[col]?.state;
        const next = toggleFlag(prev, row, col, prefs.allowQuestionMark);
        if (next.changed) {
          sound.playFlag(beforeState === 'flagged' || beforeState === 'question');
          triggerHaptic(22, prefs.hapticsEnabled);
        }
        return next;
      });
    },
    [prefs.allowQuestionMark, prefs.hapticsEnabled],
  );

  const handleTileTap = useCallback(
    (cell: Cell) => {
      if (game.phase === 'won' || game.phase === 'lost') return;

      if (cell.state === 'revealed') {
        if (cell.adjacentMines > 0) {
          setGame((prev) => {
            const next = chordCell(prev, cell.row, cell.col);
            applyRevealFeedback(next);
            return next;
          });
        }
        return;
      }

      if (tool === 'flag') {
        handleFlagAction(cell.row, cell.col);
        return;
      }

      if (cell.state === 'flagged') {
        showToast('깃발이 꽂힌 칸입니다 (깃발 모드로 해제)');
        return;
      }

      setGame((prev) => {
        const next = revealCell(prev, cell.row, cell.col);
        applyRevealFeedback(next);
        return next;
      });
    },
    [applyRevealFeedback, game.phase, handleFlagAction, showToast, tool],
  );

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
    setHoldingKey(null);
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, cell: Cell) => {
      lastPointerTypeRef.current = e.pointerType;
      if (e.button === 2) return; // mouse right-click handled by contextmenu
      if (cell.state === 'revealed' || game.phase === 'won' || game.phase === 'lost') return;
      longPressTriggeredRef.current = false;
      pressOriginRef.current = {
        x: e.clientX,
        y: e.clientY,
        row: cell.row,
        col: cell.col,
        startedAt: Date.now(),
        pointerType: e.pointerType,
      };
      setHoldingKey(`${cell.row}-${cell.col}`);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore browsers that do not support pointer capture
      }

      longPressTimerRef.current = window.setTimeout(() => {
        longPressTriggeredRef.current = true;
        handleFlagAction(cell.row, cell.col);
        clearLongPress();
      }, LONG_PRESS_MS);
    },
    [clearLongPress, game.phase, handleFlagAction],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const origin = pressOriginRef.current;
      if (!origin) return;
      const dx = e.clientX - origin.x;
      const dy = e.clientY - origin.y;
      if (shouldCancelLongPress(dx, dy, boardSize.cellPx)) {
        clearLongPress();
      }
    },
    [boardSize.cellPx, clearLongPress],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      const origin = pressOriginRef.current;
      // Fallback: if a GC pause/throttled frame delayed setTimeout, still honor a >= LONG_PRESS_MS hold.
      if (
        origin &&
        !longPressTriggeredRef.current &&
        Date.now() - origin.startedAt >= LONG_PRESS_MS
      ) {
        longPressTriggeredRef.current = true;
        handleFlagAction(origin.row, origin.col);
      }
      clearLongPress();
    },
    [clearLongPress, handleFlagAction],
  );

  const currentBest = useMemo(() => {
    return stats.byKey[statsKey(game.difficulty.id, game.mode)]?.bestTime ?? null;
  }, [game.difficulty.id, game.mode, stats.byKey]);

  const progressPct = Math.round((game.revealedSafeCount / Math.max(1, game.totalSafeCount)) * 100);
  const iconSize = Math.max(14, Math.floor(boardSize.cellPx * 0.68));
  const numberFontSize = Math.max(12, Math.floor(boardSize.cellPx * 0.56));

  const nextDifficulty = useMemo(() => {
    const idx = DIFFICULTIES.findIndex((d) => d.id === game.difficulty.id);
    if (idx < 0 || idx >= DIFFICULTIES.length - 1) return null;
    return DIFFICULTIES[idx + 1];
  }, [game.difficulty.id]);

  return (
    <div className={`app-shell ${isShaking ? 'shake' : ''}`}>
      {/* Header */}
      <header className="top-bar">
        <div className="brand-group">
          <div
            style={{ width: 32, height: 32, minWidth: 32, minHeight: 32 }}
            className="flex items-center justify-center"
          >
            <CastleCrestIcon size={28} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="brand-title">성채 지뢰찾기</div>
            <div className="brand-sub">Citadel Sweeper</div>
          </div>
        </div>

        <div className="icon-actions">
          <button
            className="stone-icon-btn"
            aria-label="소리 켜기/끄기"
            onClick={() => {
              const next = !prefs.soundEnabled;
              setPrefs((p) => ({ ...p, soundEnabled: next }));
              if (next) {
                sound.setEnabled(true);
                sound.playClick();
              }
            }}
          >
            {prefs.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            className="stone-icon-btn"
            aria-label="전적 보기"
            onClick={() => {
              sound.playClick();
              setActiveModal('stats');
            }}
          >
            <Trophy size={17} />
          </button>
          <button
            className="stone-icon-btn"
            aria-label="규칙 안내"
            onClick={() => {
              sound.playClick();
              setActiveModal('help');
            }}
          >
            <HelpCircle size={18} />
          </button>
          <button
            className="stone-icon-btn"
            aria-label="난이도 및 설정"
            onClick={() => {
              sound.playClick();
              setActiveModal('settings');
            }}
          >
            <SlidersHorizontal size={17} />
          </button>
        </div>
      </header>

      {/* HUD Panel */}
      <section className="hud-panel" aria-label="게임 상태 표시줄">
        <div className="hud-counter" aria-label={`남은 지뢰 ${game.minesRemaining}`}>
          <MineIcon size={21} />
          <span className="hud-value">{formatMines(game.minesRemaining)}</span>
        </div>

        <div className="hud-center">
          <button
            className={`reset-crest-btn ${game.phase === 'won' ? 'won' : ''} ${game.phase === 'lost' ? 'lost' : ''}`}
            aria-label="새 게임 시작"
            onClick={() => {
              sound.playClick();
              startNewGame();
            }}
          >
            <CrestStatusIcon phase={game.phase} shieldFlash={shieldFlash} size={30} />
          </button>
        </div>

        <div className="hud-counter right" aria-label={`경과 시간 ${game.elapsedSeconds}초`}>
          <span className="hud-value">{formatTimer(game.elapsedSeconds)}</span>
          <HourglassIcon size={19} />
        </div>
      </section>

      {/* Meta Ribbon */}
      <div className="meta-ribbon">
        <button
          className="realm-chip"
          onClick={() => {
            sound.playClick();
            setActiveModal('settings');
          }}
        >
          <span>{game.difficulty.name}</span>
          <span style={{ opacity: 0.72 }}>({game.difficulty.tier})</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {game.mode === 'paladin' && (
            <div className={`shield-pill ${game.shieldsRemaining === 0 ? 'spent' : ''}`}>
              <ShieldIcon size={14} active={game.shieldsRemaining > 0} />
              <span>방패 {game.shieldsRemaining}</span>
            </div>
          )}
          <span style={{ fontWeight: 600 }}>
            개척 {progressPct}%
            {currentBest !== null ? ` · 최고 ${currentBest}초` : ''}
          </span>
        </div>
      </div>

      {/* Board Area */}
      <main className="board-viewport" ref={boardViewportRef}>
        <div className="board-frame">
          <div
            className="board-grid"
            role="grid"
            aria-label="성채 지뢰찾기 격자"
            style={{
              gridTemplateColumns: `repeat(${game.difficulty.cols}, ${boardSize.cellPx}px)`,
              gridTemplateRows: `repeat(${game.difficulty.rows}, ${boardSize.cellPx}px)`,
              gap: `${boardSize.gapPx}px`,
            }}
          >
            {game.board.flat().map((cell) => {
              const key = `${cell.row}-${cell.col}`;
              let cls = 'tile ';
              if (cell.state === 'revealed') {
                if (cell.exploded) cls += 'tile-exploded';
                else if (cell.isMine) cls += 'tile-mine-shown';
                else if (cell.adjacentMines === 0) cls += 'tile-revealed tile-revealed-zero';
                else cls += 'tile-revealed';
              } else if (cell.shieldDefused) {
                cls += 'tile-shield-defused';
              } else if (cell.wrongFlag) {
                cls += 'tile-wrong-flag';
              } else if (cell.state === 'flagged') {
                cls += 'tile-flagged';
              } else {
                cls += 'tile-hidden';
              }
              if (holdingKey === key && cell.state !== 'revealed') {
                cls += ' tile-holding';
              }

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  className={cls}
                  aria-label={`${cell.row + 1}행 ${cell.col + 1}열`}
                  style={{
                    width: boardSize.cellPx,
                    height: boardSize.cellPx,
                    fontSize: numberFontSize,
                    animationDelay:
                      cell.state === 'revealed' && !cell.isMine
                        ? `${cell.revealWave * 18}ms`
                        : undefined,
                  }}
                  onPointerDown={(e) => handlePointerDown(e, cell)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    // Only allow contextmenu to toggle flags for mouse right-click.
                    // Touch/pen long-press is handled exclusively by our pointer timer & pointerup fallback.
                    const isMouseRightClick = lastPointerTypeRef.current === 'mouse';
                    if (isMouseRightClick && !longPressTriggeredRef.current && cell.state !== 'revealed') {
                      handleFlagAction(cell.row, cell.col);
                    }
                  }}
                  onClick={() => {
                    if (longPressTriggeredRef.current) {
                      longPressTriggeredRef.current = false;
                      return;
                    }
                    handleTileTap(cell);
                  }}
                >
                  {cell.state === 'flagged' && !cell.wrongFlag && (
                    <FlagIcon size={iconSize} warded={cell.shieldDefused} />
                  )}
                  {cell.wrongFlag && <WrongCrossIcon size={iconSize} />}
                  {cell.state === 'question' && <QuestionRuneIcon size={iconSize} />}
                  {cell.state === 'revealed' && cell.isMine && <MineIcon size={iconSize} />}
                  {cell.state === 'revealed' && !cell.isMine && cell.adjacentMines > 0 && (
                    <span className={`num-${cell.adjacentMines}`}>{cell.adjacentMines}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Bottom Ergonomic Mode Switch */}
      <footer className="bottom-bar" aria-label="도구 선택">
        <button
          type="button"
          className={`tool-btn ${tool === 'reveal' ? 'active-reveal' : ''}`}
          aria-pressed={tool === 'reveal'}
          onClick={() => {
            sound.playClick();
            setTool('reveal');
          }}
        >
          <PickaxeIcon size={22} />
          <span>탐색 (열기)</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${tool === 'flag' ? 'active-flag' : ''}`}
          aria-pressed={tool === 'flag'}
          onClick={() => {
            sound.playClick();
            setTool('flag');
          }}
        >
          <FlagIcon size={22} />
          <span>깃발 (봉인)</span>
        </button>
      </footer>

      {/* Toast */}
      {toast && (
        <div className={`toast-banner ${toast.kind === 'shield' ? 'shield' : ''}`}>
          {toast.msg}
        </div>
      )}

      {/* SETTINGS / REALM MODAL */}
      {activeModal === 'settings' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <CastleCrestIcon size={22} />
                <span>전장 및 설정</span>
              </div>
              <button className="modal-close-btn" aria-label="닫기" onClick={() => setActiveModal(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="section-label">성채 난이도 선택</div>
              <div className="difficulty-list">
                {DIFFICULTIES.map((d) => {
                  const selected = d.id === prefs.difficulty;
                  const best = stats.byKey[statsKey(d.id, prefs.mode)]?.bestTime ?? null;
                  return (
                    <button
                      key={d.id}
                      className={`difficulty-card ${selected ? 'selected' : ''}`}
                      onClick={() => handleSelectDifficulty(d.id)}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15, color: '#f7e5be' }}>{d.name}</div>
                        <div style={{ fontSize: 12, color: '#bcae96', marginTop: 2 }}>{d.subtitle}</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <span className="diff-tier">{d.tier}</span>
                        <span style={{ fontSize: 11, color: '#d7be8e' }}>
                          {best !== null ? `최고 ${best}초` : '미개척'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="section-label">기사 서약 (게임 모드)</div>
              <div className="mode-switch">
                <button
                  className={`mode-card ${prefs.mode === 'paladin' ? 'selected' : ''}`}
                  onClick={() => handleSelectMode('paladin')}
                >
                  <ShieldIcon size={22} active />
                  <span style={{ fontWeight: 700, fontSize: 13 }}>성기사 모드</span>
                  <span style={{ fontSize: 11, color: '#bca98c' }}>방패 1회 보호</span>
                </button>
                <button
                  className={`mode-card ${prefs.mode === 'classic' ? 'selected' : ''}`}
                  onClick={() => handleSelectMode('classic')}
                >
                  <MineIcon size={22} />
                  <span style={{ fontWeight: 700, fontSize: 13 }}>클래식 모드</span>
                  <span style={{ fontSize: 11, color: '#bca98c' }}>단 한 번의 실수도 금지</span>
                </button>
              </div>

              <div className="section-label">환경 설정</div>
              <div className="setting-row">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>물음표(?) 표식 사용</div>
                  <div style={{ fontSize: 11, color: '#bcae96' }}>깃발 다음 단계로 미확정 표식 순환</div>
                </div>
                <button
                  className={`toggle-pill ${prefs.allowQuestionMark ? 'on' : ''}`}
                  onClick={() => {
                    sound.playClick();
                    setPrefs((p) => ({ ...p, allowQuestionMark: !p.allowQuestionMark }));
                  }}
                >
                  {prefs.allowQuestionMark ? '켬' : '끔'}
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>효과음</div>
                  <div style={{ fontSize: 11, color: '#bcae96' }}>오프라인 Web Audio 합성음</div>
                </div>
                <button
                  className={`toggle-pill ${prefs.soundEnabled ? 'on' : ''}`}
                  onClick={() => setPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
                >
                  {prefs.soundEnabled ? '켬' : '끔'}
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>진동 피드백</div>
                  <div style={{ fontSize: 11, color: '#bcae96' }}>깃발 설치 및 폭발 시 햅틱</div>
                </div>
                <button
                  className={`toggle-pill ${prefs.hapticsEnabled ? 'on' : ''}`}
                  onClick={() => {
                    sound.playClick();
                    setPrefs((p) => ({ ...p, hapticsEnabled: !p.hapticsEnabled }));
                  }}
                >
                  {prefs.hapticsEnabled ? '켬' : '끔'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STATS MODAL */}
      {activeModal === 'stats' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <Trophy size={20} color="#f4d078" />
                <span>왕실 연대기 (전적)</span>
              </div>
              <button className="modal-close-btn" aria-label="닫기" onClick={() => setActiveModal(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="result-stats-grid">
                <div className="stat-box">
                  <div className="stat-box-label">현재 연승</div>
                  <div className="stat-box-val">{stats.currentStreak}승</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-label">최고 연승</div>
                  <div className="stat-box-val">{stats.bestStreak}승</div>
                </div>
              </div>

              <div className="section-label">
                {prefs.mode === 'paladin' ? '성기사 모드 기록' : '클래식 모드 기록'}
              </div>
              {DIFFICULTIES.map((d) => {
                const entry = stats.byKey[statsKey(d.id, prefs.mode)] ?? {
                  played: 0,
                  won: 0,
                  bestTime: null,
                };
                const winRate = entry.played > 0 ? Math.round((entry.won / entry.played) * 100) : 0;
                return (
                  <div key={d.id} className="stats-table-row">
                    <div>
                      <div style={{ fontWeight: 700, color: '#f5e2ba' }}>
                        {d.name} <span style={{ color: '#b89b6e', fontSize: 11 }}>({d.tier})</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#b3a188', marginTop: 2 }}>
                        {entry.won}승 / {entry.played}전 ({winRate}%)
                      </div>
                    </div>
                    <div style={{ fontWeight: 800, color: '#f4d078', fontFamily: 'monospace', fontSize: 14 }}>
                      {entry.bestTime !== null ? `${entry.bestTime}s` : '--'}
                    </div>
                  </div>
                );
              })}

              <button
                className="secondary-btn"
                onClick={() => {
                  sound.playClick();
                  setStats({ byKey: {}, currentStreak: 0, bestStreak: 0 });
                  showToast('전적이 초기화되었습니다');
                }}
              >
                전적 초기화
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HELP MODAL */}
      {activeModal === 'help' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <HelpCircle size={20} color="#f4d078" />
                <span>정찰 교범 (규칙)</span>
              </div>
              <button className="modal-close-btn" aria-label="닫기" onClick={() => setActiveModal(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="help-item">
                <PickaxeIcon size={24} />
                <div>
                  <strong style={{ color: '#f6dfab' }}>타일 탐색 & 안전 출발</strong>
                  <div>첫 번째 터치는 절대 지뢰가 아니며 주변 3×3 영역이 안전하게 열립니다.</div>
                </div>
              </div>
              <div className="help-item">
                <FlagIcon size={24} />
                <div>
                  <strong style={{ color: '#f6dfab' }}>깃발 설치 (길게 누르기)</strong>
                  <div>돌 타일을 길게 누르거나 하단 <strong>깃발 모드</strong>를 선택해 지뢰 위치를 봉인하세요.</div>
                </div>
              </div>
              <div className="help-item">
                <span style={{ fontFamily: 'Georgia, serif', fontWeight: 900, fontSize: 20, color: '#f4d078', width: 24, textAlign: 'center', flexShrink: 0 }}>
                  2
                </span>
                <div>
                  <strong style={{ color: '#f6dfab' }}>주변 일괄 개방 (코드)</strong>
                  <div>열린 숫자의 주위 깃발 수가 그 숫자와 같을 때 숫자를 다시 탭하면 나머지 안전한 칸이 한꺼번에 열립니다.</div>
                </div>
              </div>
              <div className="help-item">
                <ShieldIcon size={24} active />
                <div>
                  <strong style={{ color: '#f6dfab' }}>수호의 방패 (성기사 모드)</strong>
                  <div>지뢰를 한 번 밟아도 성기사의 방패가 대신 막아내며 해당 지뢰를 파란 깃발로 봉인합니다.</div>
                </div>
              </div>
              <button className="primary-btn" onClick={() => setActiveModal(null)}>
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULT MODAL */}
      {activeModal === 'result' && (game.phase === 'won' || game.phase === 'lost') && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <CrestStatusIcon phase={game.phase} size={26} />
                <span>{game.phase === 'won' ? '성채 탈환 성공!' : '성채가 함락되었습니다'}</span>
              </div>
              <button className="modal-close-btn" aria-label="닫기" onClick={() => setActiveModal(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {isNewBest && game.phase === 'won' && (
                <div className="new-best-badge">
                  <Sparkles size={14} />
                  <span>신기록 달성!</span>
                </div>
              )}

              <div className="result-stats-grid">
                <div className="stat-box">
                  <div className="stat-box-label">소요 시간</div>
                  <div className="stat-box-val">{game.elapsedSeconds}초</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-label">개척률</div>
                  <div className="stat-box-val">{progressPct}%</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-label">전장</div>
                  <div className="stat-box-val" style={{ fontSize: 15 }}>{game.difficulty.name}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-label">방패 사용</div>
                  <div className="stat-box-val">
                    {game.mode === 'paladin' ? `${game.shieldsUsed} / 1` : '없음'}
                  </div>
                </div>
              </div>

              <button
                className="primary-btn"
                onClick={() => {
                  sound.playClick();
                  setActiveModal(null);
                  startNewGame();
                }}
              >
                다시 출정하기
              </button>

              {game.phase === 'won' && nextDifficulty && (
                <button
                  className="secondary-btn"
                  onClick={() => handleSelectDifficulty(nextDifficulty.id)}
                >
                  다음 성채: {nextDifficulty.name} ({nextDifficulty.tier})
                </button>
              )}

              <button className="secondary-btn" onClick={() => setActiveModal(null)}>
                전장 살펴보기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXIT CONFIRM MODAL (Android Back Button) */}
      {activeModal === 'exit' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <CastleCrestIcon size={22} />
                <span>전장을 떠나시겠습니까?</span>
              </div>
              <button className="modal-close-btn" aria-label="닫기" onClick={() => setActiveModal(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ fontSize: 13, color: '#dfcfb2', lineHeight: 1.5 }}>
                앱을 종료하시겠습니까? 현재 진행 중인 판은 저장되지 않습니다.
              </div>
              <button
                className="primary-btn"
                onClick={() => {
                  try {
                    CapApp.exitApp();
                  } catch {
                    setActiveModal(null);
                  }
                }}
              >
                종료하기
              </button>
              <button className="secondary-btn" onClick={() => setActiveModal(null)}>
                계속 플레이
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
