import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Shuffle, SkipForward, Trash2 } from 'lucide-react';
import type { ThemeMode } from '../../types/kui';

const COLS = 68;
const ROWS = 34;
const CELL = 11;
const W = COLS * CELL;
const H = ROWS * CELL;

type PresetId = 'gliderGun' | 'pulsar' | 'acorn' | 'random';

const GLIDER_GUN: [number, number][] = [
  [5, 1], [5, 2], [6, 1], [6, 2],
  [5, 11], [6, 11], [7, 11], [4, 12], [8, 12], [3, 13], [9, 13], [3, 14], [9, 14],
  [6, 15], [4, 16], [8, 16], [5, 17], [6, 17], [7, 17], [6, 18],
  [3, 21], [4, 21], [5, 21], [3, 22], [4, 22], [5, 22], [2, 23], [6, 23],
  [1, 25], [2, 25], [6, 25], [7, 25],
  [3, 35], [4, 35], [3, 36], [4, 36],
];

const PULSAR_OFFSETS: [number, number][] = [
  [2, 4], [2, 5], [2, 6], [4, 2], [5, 2], [6, 2],
  [7, 4], [7, 5], [7, 6], [4, 7], [5, 7], [6, 7],
];

const ACORN: [number, number][] = [
  [0, 1], [1, 3], [2, 0], [2, 1], [2, 4], [2, 5], [2, 6],
];

function buildGrid(preset: PresetId): Uint8Array {
  const g = new Uint8Array(ROWS * COLS);
  const put = (r: number, c: number) => {
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) g[r * COLS + c] = 1;
  };
  if (preset === 'gliderGun') {
    for (const [r, c] of GLIDER_GUN) put(r + 3, c + 4);
  } else if (preset === 'pulsar') {
    const cr = Math.floor(ROWS / 2);
    const cc = Math.floor(COLS / 2);
    for (const [dr, dc] of PULSAR_OFFSETS) {
      put(cr + dr, cc + dc);
      put(cr - dr, cc + dc);
      put(cr + dr, cc - dc);
      put(cr - dr, cc - dc);
    }
  } else if (preset === 'acorn') {
    const cr = Math.floor(ROWS / 2);
    const cc = Math.floor(COLS / 2);
    for (const [dr, dc] of ACORN) put(cr + dr, cc + dc);
  } else {
    for (let i = 0; i < g.length; i++) g[i] = Math.random() < 0.24 ? 1 : 0;
  }
  return g;
}

export const GameOfLifeSandbox: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<Uint8Array>(buildGrid('gliderGun'));
  const nextRef = useRef<Uint8Array>(new Uint8Array(ROWS * COLS));
  const paintingRef = useRef<{ active: boolean; value: number }>({ active: false, value: 1 });

  const [running, setRunning] = useState(true);
  const [speedMs, setSpeedMs] = useState(95);
  const [preset, setPreset] = useState<PresetId>('gliderGun');
  const [stats, setStats] = useState({ gen: 0, alive: 36 });

  const themeRef = useRef(theme);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const drawGrid = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isLight = themeRef.current === 'light';
    const bg = isLight ? '#f4f5f7' : '#1e2026';
    const gridLine = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)';
    const cellColor = isLight ? '#18181b' : '#f4f5f7';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Crisp subtle lattice
    ctx.fillStyle = gridLine;
    for (let c = 1; c < COLS; c++) ctx.fillRect(c * CELL, 0, 1, H);
    for (let r = 1; r < ROWS; r++) ctx.fillRect(0, r * CELL, W, 1);

    // Living cells
    const g = gridRef.current;
    ctx.fillStyle = cellColor;
    for (let r = 0; r < ROWS; r++) {
      const rowOff = r * COLS;
      const y = r * CELL + 1;
      for (let c = 0; c < COLS; c++) {
        if (g[rowOff + c]) {
          ctx.fillRect(c * CELL + 1, y, CELL - 2, CELL - 2);
        }
      }
    }
  }, []);

  const step = useCallback(() => {
    const cur = gridRef.current;
    const nxt = nextRef.current;
    let alive = 0;

    for (let r = 0; r < ROWS; r++) {
      const rUp = ((r - 1 + ROWS) % ROWS) * COLS;
      const rMid = r * COLS;
      const rDn = ((r + 1) % ROWS) * COLS;
      for (let c = 0; c < COLS; c++) {
        const cL = (c - 1 + COLS) % COLS;
        const cR = (c + 1) % COLS;
        const n =
          cur[rUp + cL] + cur[rUp + c] + cur[rUp + cR] +
          cur[rMid + cL] + cur[rMid + cR] +
          cur[rDn + cL] + cur[rDn + c] + cur[rDn + cR];
        const cell = cur[rMid + c];
        const nextVal = cell ? (n === 2 || n === 3 ? 1 : 0) : n === 3 ? 1 : 0;
        nxt[rMid + c] = nextVal;
        alive += nextVal;
      }
    }

    gridRef.current = nxt;
    nextRef.current = cur;
    setStats((s) => ({ gen: s.gen + 1, alive }));
    drawGrid();
  }, [drawGrid]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGrid();
  }, [drawGrid, theme]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(step, speedMs);
    return () => window.clearInterval(id);
  }, [running, speedMs, step]);

  const loadPreset = (id: PresetId) => {
    setPreset(id);
    const next = buildGrid(id);
    gridRef.current = next;
    let alive = 0;
    for (let i = 0; i < next.length; i++) alive += next[i];
    setStats({ gen: 0, alive });
    drawGrid();
  };

  const clearAll = () => {
    gridRef.current = new Uint8Array(ROWS * COLS);
    setStats({ gen: 0, alive: 0 });
    setRunning(false);
    drawGrid();
  };

  const paintCell = (e: React.PointerEvent<HTMLCanvasElement>, initial = false) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    const idx = r * COLS + c;
    if (initial) {
      paintingRef.current = { active: true, value: gridRef.current[idx] ? 0 : 1 };
    }
    if (!paintingRef.current.active) return;
    if (gridRef.current[idx] !== paintingRef.current.value) {
      gridRef.current[idx] = paintingRef.current.value;
      let alive = 0;
      for (let i = 0; i < gridRef.current.length; i++) alive += gridRef.current[i];
      setStats((s) => ({ ...s, alive }));
      drawGrid();
    }
  };

  return (
    <div className="kui-panel rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'gliderGun', label: '滑翔机枪' },
              { id: 'pulsar', label: '脉冲星' },
              { id: 'acorn', label: '橡果演化' },
              { id: 'random', label: '随机生态' },
            ] as { id: PresetId; label: string }[]
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => loadPreset(p.id)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition ${
                preset === p.id
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-ui mr-1 text-[11px] text-[var(--text-2)]">
            GEN {stats.gen} · LIVE {stats.alive}
          </span>

          <button
            type="button"
            onClick={() => setSpeedMs((s) => (s === 140 ? 95 : s === 95 ? 45 : 140))}
            className="font-mono-ui cursor-pointer rounded-lg border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            {speedMs === 140 ? '1x' : speedMs === 95 ? '2x' : '4x'}
          </button>

          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            aria-label={running ? 'Pause' : 'Play'}
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={step}
            title="单步演化"
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => loadPreset('random')}
            title="随机重置"
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={clearAll}
            title="清空画布"
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border-strong)]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => paintCell(e, true)}
          onPointerMove={(e) => paintCell(e, false)}
          onPointerUp={() => {
            paintingRef.current.active = false;
          }}
          onPointerLeave={() => {
            paintingRef.current.active = false;
          }}
          style={{ width: '100%', aspectRatio: `${W} / ${H}` }}
          className="block cursor-crosshair touch-none"
          aria-label="Conway Game of Life Sandbox"
        />
      </div>

      <div className="font-mono-ui mt-3 flex items-center justify-between text-[11px] text-[var(--text-3)]">
        <span>CLICK OR DRAG ON GRID TO PAINT LIVING CELLS</span>
        <span>CONWAY CELLULAR AUTOMATON · {COLS}×{ROWS}</span>
      </div>
    </div>
  );
};
