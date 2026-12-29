import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bot, RotateCcw } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode } from '../../types/kui';
import { sfx } from '../../utils/sfx';
import { SlidingNumber } from '../ui/SlidingNumber';

type Board = number[][];
type Dir = 'up' | 'down' | 'left' | 'right';

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

function cloneBoard(b: Board): Board {
  return b.map((row) => [...row]);
}

function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function spawnTile(board: Board): Board {
  const b = cloneBoard(board);
  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (b[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return b;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  b[r][c] = Math.random() < 0.9 ? 2 : 4;
  return b;
}

function initBoard(): Board {
  return spawnTile(spawnTile(emptyBoard()));
}

function slideRowLeft(row: number[]): { row: number[]; gained: number; moved: boolean } {
  const vals = row.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < vals.length; i++) {
    if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
      const merged = vals[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(vals[i]);
    }
  }
  while (out.length < 4) out.push(0);
  const moved = out.some((v, i) => v !== row[i]);
  return { row: out, gained, moved };
}

function moveBoard(board: Board, dir: Dir): { board: Board; gained: number; moved: boolean } {
  const next = emptyBoard();
  let gained = 0;
  let moved = false;

  if (dir === 'left') {
    for (let r = 0; r < 4; r++) {
      const res = slideRowLeft(board[r]);
      next[r] = res.row;
      gained += res.gained;
      if (res.moved) moved = true;
    }
  } else if (dir === 'right') {
    for (let r = 0; r < 4; r++) {
      const res = slideRowLeft([...board[r]].reverse());
      next[r] = res.row.reverse();
      gained += res.gained;
      if (res.moved) moved = true;
    }
  } else if (dir === 'up') {
    for (let c = 0; c < 4; c++) {
      const col = [board[0][c], board[1][c], board[2][c], board[3][c]];
      const res = slideRowLeft(col);
      for (let r = 0; r < 4; r++) next[r][c] = res.row[r];
      gained += res.gained;
      if (res.moved) moved = true;
    }
  } else {
    for (let c = 0; c < 4; c++) {
      const col = [board[3][c], board[2][c], board[1][c], board[0][c]];
      const res = slideRowLeft(col);
      const rev = res.row.reverse();
      for (let r = 0; r < 4; r++) next[r][c] = rev[r];
      gained += res.gained;
      if (res.moved) moved = true;
    }
  }

  return { board: next, gained, moved };
}

function canMoveAny(board: Board): boolean {
  return DIRS.some((d) => moveBoard(board, d).moved);
}

// Snake-weight matrix favors keeping highest tile anchored at top-left corner
const WEIGHTS = [
  [65536, 32768, 16384, 8192],
  [512, 1024, 2048, 4096],
  [256, 128, 64, 32],
  [2, 4, 8, 16],
];

function evaluateBoard(b: Board): number {
  let score = 0;
  let empty = 0;
  let penalty = 0;

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = b[r][c];
      if (v === 0) {
        empty++;
      } else {
        score += v * WEIGHTS[r][c];
        if (c < 3 && b[r][c + 1] > 0) penalty += Math.abs(v - b[r][c + 1]) * 4;
        if (r < 3 && b[r + 1][c] > 0) penalty += Math.abs(v - b[r + 1][c]) * 4;
      }
    }
  }
  return score + empty * 22000 - penalty;
}

function expectimax(b: Board, depth: number, isPlayer: boolean): number {
  if (depth === 0) return evaluateBoard(b);

  if (isPlayer) {
    let best = -Infinity;
    let movedAny = false;
    for (const d of DIRS) {
      const res = moveBoard(b, d);
      if (!res.moved) continue;
      movedAny = true;
      const val = expectimax(res.board, depth - 1, false) + res.gained * 80;
      if (val > best) best = val;
    }
    return movedAny ? best : -1e9;
  }

  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (b[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return evaluateBoard(b);

  // Sample up to 6 empty cells for fast 60fps UI responsiveness
  const step = Math.max(1, Math.floor(empties.length / 6));
  let total = 0;
  let samples = 0;
  for (let i = 0; i < empties.length; i += step) {
    const [r, c] = empties[i];
    b[r][c] = 2;
    total += 0.9 * expectimax(b, depth - 1, true);
    b[r][c] = 4;
    total += 0.1 * expectimax(b, depth - 1, true);
    b[r][c] = 0;
    samples++;
  }
  return total / Math.max(1, samples);
}

function chooseBestMove(board: Board): { bestDir: Dir | null; scores: Record<Dir, number | null> } {
  const scores: Record<Dir, number | null> = { up: null, down: null, left: null, right: null };
  let bestDir: Dir | null = null;
  let bestVal = -Infinity;

  for (const d of DIRS) {
    const res = moveBoard(board, d);
    if (!res.moved) continue;
    const val = expectimax(res.board, 3, false) + res.gained * 80;
    scores[d] = Math.round(val / 1000);
    if (val > bestVal) {
      bestVal = val;
      bestDir = d;
    }
  }
  return { bestDir, scores };
}

function tileTone(val: number): string {
  if (val === 0) return 'bg-[var(--bg)] text-transparent border-[var(--border)]';
  if (val <= 4) return 'bg-[var(--surface-solid)] text-[var(--text)] border-[var(--border)]';
  if (val <= 16) return 'bg-[var(--surface-hover)] text-[var(--text)] border-[var(--border-strong)]';
  if (val <= 64)
    return 'bg-[var(--text-3)] text-[var(--invert-text)] border-[var(--border-strong)]';
  return 'bg-[var(--invert-bg)] text-[var(--invert-text)] border-[var(--invert-bg)]';
}

const STORAGE_KEY = 'kui-2048-state-v1';

interface Game2048State {
  board: Board;
  score: number;
  best: number;
}

function isValidBoard(b: unknown): b is Board {
  if (!Array.isArray(b) || b.length !== 4) return false;
  let nonZero = 0;
  for (const row of b) {
    if (!Array.isArray(row) || row.length !== 4) return false;
    for (const v of row) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return false;
      if (v > 0) nonZero++;
    }
  }
  return nonZero > 0;
}

function loadSaved2048(): Game2048State {
  if (typeof window === 'undefined') {
    return { board: initBoard(), score: 0, best: 0 };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidBoard(parsed?.board)) {
        const score = typeof parsed.score === 'number' && parsed.score >= 0 ? parsed.score : 0;
        const best = typeof parsed.best === 'number' && parsed.best >= score ? parsed.best : score;
        return { board: parsed.board, score, best };
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return { board: initBoard(), score: 0, best: 0 };
}

export const Ai2048Game: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const t = TRANSLATIONS[lang].games.g2048;
  const [game, setGame] = useState<Game2048State>(() => loadSaved2048());
  const { board, score, best } = game;
  const [aiAuto, setAiAuto] = useState(false);
  const [speedMs, setSpeedMs] = useState(110);
  const [aiScores, setAiScores] = useState<Record<Dir, number | null>>({
    up: null,
    down: null,
    left: null,
    right: null,
  });
  const [lastDir, setLastDir] = useState<Dir | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const gameOver = !canMoveAny(board);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    } catch {
      // ignore quota/private mode errors
    }
  }, [game]);

  const applyMove = useCallback((dir: Dir) => {
    setGame((prev) => {
      const res = moveBoard(prev.board, dir);
      if (!res.moved) return prev;
      sfx.tileMerge(res.gained);
      const nextScore = prev.score + res.gained;
      return {
        board: spawnTile(res.board),
        score: nextScore,
        best: Math.max(prev.best, nextScore),
      };
    });
    setLastDir(dir);
  }, []);

  const reset = () => {
    setAiAuto(false);
    setGame((prev) => ({
      board: initBoard(),
      score: 0,
      best: prev.best,
    }));
    setLastDir(null);
    setAiScores({ up: null, down: null, left: null, right: null });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const map: Record<string, Dir> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        W: 'up',
        s: 'down',
        S: 'down',
        a: 'left',
        A: 'left',
        d: 'right',
        D: 'right',
      };
      const dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      setAiAuto(false);
      applyMove(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyMove]);

  useEffect(() => {
    if (!aiAuto || gameOver) return;
    const id = window.setTimeout(() => {
      const { bestDir, scores } = chooseBestMove(board);
      setAiScores(scores);
      if (bestDir) applyMove(bestDir);
      else setAiAuto(false);
    }, speedMs);
    return () => window.clearTimeout(id);
  }, [aiAuto, board, gameOver, speedMs, applyMove]);

  const maxTile = Math.max(...board.flat());

  return (
    <div className="kui-panel rounded-2xl p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-center md:gap-6">
        {/* Left: 4x4 Monochrome Board (supports native touch swipe on mobile!) */}
        <div className="md:col-span-7">
          <div
            onTouchStart={(e) => {
              const t0 = e.touches[0];
              if (t0) swipeStartRef.current = { x: t0.clientX, y: t0.clientY };
            }}
            onTouchEnd={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              const t1 = e.changedTouches[0];
              if (!start || !t1) return;
              const dx = t1.clientX - start.x;
              const dy = t1.clientY - start.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
              setAiAuto(false);
              if (Math.abs(dx) > Math.abs(dy)) {
                applyMove(dx > 0 ? 'right' : 'left');
              } else {
                applyMove(dy > 0 ? 'down' : 'up');
              }
            }}
            className="mx-auto grid max-w-[360px] touch-none select-none grid-cols-4 gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-solid)] p-2.5 sm:max-w-[380px] sm:gap-2.5 sm:p-3"
          >
            {board.flat().map((val, idx) => (
              <div
                key={idx}
                className={`font-mono-ui flex aspect-square items-center justify-center rounded-xl border text-lg font-bold transition-all duration-100 sm:text-2xl ${tileTone(
                  val
                )}`}
              >
                {val > 0 ? val : ''}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Score + Expectimax AI Decision Telemetry */}
        <div className="flex flex-col justify-between space-y-4 md:col-span-5">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="font-mono-ui text-[10px] text-[var(--text-3)]">SCORE</div>
              <div className="font-mono-ui mt-1 text-lg font-bold text-[var(--text)]">
                <SlidingNumber value={score} />
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="font-mono-ui text-[10px] text-[var(--text-3)]">BEST</div>
              <div className="font-mono-ui mt-1 text-lg font-bold text-[var(--text)]">
                <SlidingNumber value={best} />
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="font-mono-ui text-[10px] text-[var(--text-3)]">PEAK</div>
              <div className="font-mono-ui mt-1 text-lg font-bold text-[var(--text)]">
                <SlidingNumber value={maxTile} />
              </div>
            </div>
          </div>

          {/* AI Auto-Play Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAiAuto((v) => !v)}
              disabled={gameOver}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                aiAuto
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-solid)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <Bot className="h-4 w-4" />
              {aiAuto ? t.aiRunning : t.aiStart}
            </button>

            <button
              type="button"
              onClick={() => setSpeedMs((s) => (s === 180 ? 110 : s === 110 ? 35 : 180))}
              className="font-mono-ui cursor-pointer rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              {speedMs === 180 ? '1x' : speedMs === 110 ? '2x' : 'MAX'}
            </button>

            <button
              type="button"
              onClick={reset}
              className="cursor-pointer rounded-xl border border-[var(--border)] p-2.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              aria-label="Restart 2048"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Live 4-Direction Expectimax Heuristic Eval */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="font-mono-ui mb-2.5 flex items-center justify-between text-[10.5px] text-[var(--text-3)]">
              <span>AI EXPECTIMAX EVAL</span>
              <span>{gameOver ? 'GAME OVER' : lastDir ? `MOVE: ${lastDir.toUpperCase()}` : 'READY'}</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'up', icon: ArrowUp },
                  { id: 'down', icon: ArrowDown },
                  { id: 'left', icon: ArrowLeft },
                  { id: 'right', icon: ArrowRight },
                ] as { id: Dir; icon: React.ComponentType<{ className?: string }> }[]
              ).map((item) => {
                const Icon = item.icon;
                const active = lastDir === item.id;
                const sc = aiScores[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAiAuto(false);
                      applyMove(item.id);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border py-2.5 transition active:scale-95 sm:py-2 ${
                      active
                        ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                        : 'border-[var(--border)] bg-[var(--surface-solid)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="font-mono-ui mt-1 text-[10px]">
                      {sc !== null ? sc : '--'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
            {t.hint}
          </div>
        </div>
      </div>
    </div>
  );
};
