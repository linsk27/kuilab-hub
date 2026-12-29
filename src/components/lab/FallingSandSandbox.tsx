import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, RotateCcw, Trash2 } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode, ThemeMode } from '../../types/kui';

const COLS = 152;
const ROWS = 80;
const CELL = 5;
const W = COLS * CELL;
const H = ROWS * CELL;

// 0 = empty, 1 = sand, 2 = water, 3 = wall
type Material = 0 | 1 | 2 | 3;

function seedHourglass(grid: Uint8Array, shade: Uint8Array) {
  grid.fill(0);
  // Build two angled monochrome stone funnels + initial sand pile
  for (let i = 0; i < 36; i++) {
    const r = 24 + Math.floor(i * 0.55);
    const cL = 34 + i;
    const cR = COLS - 35 - i;
    for (let dy = 0; dy < 2; dy++) {
      if (r + dy < ROWS) {
        grid[(r + dy) * COLS + cL] = 3;
        grid[(r + dy) * COLS + cR] = 3;
      }
    }
  }
  // Pour starter sand above the funnel
  for (let r = 4; r < 22; r++) {
    for (let c = 52; c < COLS - 52; c++) {
      if (Math.random() < 0.62) {
        grid[r * COLS + c] = 1;
        shade[r * COLS + c] = Math.floor(Math.random() * 4);
      }
    }
  }
}

export const FallingSandSandbox: React.FC<{ theme: ThemeMode; lang: LangCode }> = ({
  theme,
  lang,
}) => {
  const t = TRANSLATIONS[lang].games.sand;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<Uint8Array>(new Uint8Array(ROWS * COLS));
  const shadeRef = useRef<Uint8Array>(new Uint8Array(ROWS * COLS));
  const pointerRef = useRef({ down: false, c: 0, r: 0 });

  const [material, setMaterial] = useState<Material>(1);
  const [brush, setBrush] = useState(3);
  const [invertedGravity, setInvertedGravity] = useState(false);
  const [particleCount, setParticleCount] = useState(0);

  const cfgRef = useRef({ theme, material, brush, invertedGravity });
  useEffect(() => {
    cfgRef.current = { theme, material, brush, invertedGravity };
  }, [theme, material, brush, invertedGravity]);

  useEffect(() => {
    seedHourglass(gridRef.current, shadeRef.current);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = W;
    canvas.height = H;

    let rafId = 0;
    let frame = 0;

    const paint = () => {
      const ptr = pointerRef.current;
      if (!ptr.down) return;
      const { material: mat, brush: rad } = cfgRef.current;
      const g = gridRef.current;
      const sh = shadeRef.current;

      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (dr * dr + dc * dc > rad * rad + 1) continue;
          const r = ptr.r + dr;
          const c = ptr.c + dc;
          if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
          const idx = r * COLS + c;
          if (mat === 0 || mat === 3) {
            g[idx] = mat;
          } else if (g[idx] === 0 && Math.random() < 0.72) {
            g[idx] = mat;
            sh[idx] = Math.floor(Math.random() * 4);
          }
        }
      }
    };

    const stepPhysics = () => {
      const g = gridRef.current;
      const sh = shadeRef.current;
      const dir = cfgRef.current.invertedGravity ? -1 : 1;
      const rStart = dir === 1 ? ROWS - 2 : 1;
      const rEnd = dir === 1 ? -1 : ROWS;
      const rStep = dir === 1 ? -1 : 1;

      for (let r = rStart; r !== rEnd; r += rStep) {
        const leftToRight = (r + frame) % 2 === 0;
        for (let ci = 0; ci < COLS; ci++) {
          const c = leftToRight ? ci : COLS - 1 - ci;
          const idx = r * COLS + c;
          const cell = g[idx];
          if (cell !== 1 && cell !== 2) continue;

          const nr = r + dir;
          if (nr < 0 || nr >= ROWS) continue;
          const below = nr * COLS + c;

          if (cell === 1) {
            // Sand falls through empty or sinks through water
            if (g[below] === 0 || g[below] === 2) {
              const tmp = g[below];
              const tmpS = sh[below];
              g[below] = 1;
              sh[below] = sh[idx];
              g[idx] = tmp;
              sh[idx] = tmpS;
              continue;
            }
            const d1 = Math.random() < 0.5 ? -1 : 1;
            const c1 = c + d1;
            const c2 = c - d1;
            if (c1 >= 0 && c1 < COLS && (g[nr * COLS + c1] === 0 || g[nr * COLS + c1] === 2)) {
              const target = nr * COLS + c1;
              const tmp = g[target];
              g[target] = 1;
              sh[target] = sh[idx];
              g[idx] = tmp;
            } else if (c2 >= 0 && c2 < COLS && (g[nr * COLS + c2] === 0 || g[nr * COLS + c2] === 2)) {
              const target = nr * COLS + c2;
              const tmp = g[target];
              g[target] = 1;
              sh[target] = sh[idx];
              g[idx] = tmp;
            }
          } else {
            // Water flows downward, diagonally, then sideways
            if (g[below] === 0) {
              g[below] = 2;
              g[idx] = 0;
              continue;
            }
            const d1 = Math.random() < 0.5 ? -1 : 1;
            const diag1 = c + d1;
            const diag2 = c - d1;
            if (diag1 >= 0 && diag1 < COLS && g[nr * COLS + diag1] === 0) {
              g[nr * COLS + diag1] = 2;
              g[idx] = 0;
            } else if (diag2 >= 0 && diag2 < COLS && g[nr * COLS + diag2] === 0) {
              g[nr * COLS + diag2] = 2;
              g[idx] = 0;
            } else if (diag1 >= 0 && diag1 < COLS && g[r * COLS + diag1] === 0) {
              g[r * COLS + diag1] = 2;
              g[idx] = 0;
            } else if (diag2 >= 0 && diag2 < COLS && g[r * COLS + diag2] === 0) {
              g[r * COLS + diag2] = 2;
              g[idx] = 0;
            }
          }
        }
      }
    };

    const draw = () => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;
      frame++;

      paint();
      stepPhysics();

      const isLight = cfgRef.current.theme === 'light';
      const bg = isLight ? '#f4f5f7' : '#2d3038';
      const sandShades = isLight
        ? ['#18181b', '#2b2d34', '#3f424c', '#525663']
        : ['#f7f8fa', '#e1e4eb', '#c6cbd6', '#aeb4c2'];
      const waterColor = isLight ? 'rgba(24,24,27,0.34)' : 'rgba(220,225,238,0.42)';
      const wallColor = isLight ? '#717684' : '#636878';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const g = gridRef.current;
      const sh = shadeRef.current;
      let count = 0;

      for (let r = 0; r < ROWS; r++) {
        const off = r * COLS;
        const y = r * CELL;
        for (let c = 0; c < COLS; c++) {
          const cell = g[off + c];
          if (cell === 0) continue;
          if (cell === 1) {
            count++;
            ctx.fillStyle = sandShades[sh[off + c] & 3];
            ctx.fillRect(c * CELL, y, CELL, CELL);
          } else if (cell === 2) {
            count++;
            ctx.fillStyle = waterColor;
            ctx.fillRect(c * CELL, y, CELL, CELL);
          } else {
            ctx.fillStyle = wallColor;
            ctx.fillRect(c * CELL, y, CELL, CELL);
          }
        }
      }

      if (frame % 12 === 0) setParticleCount(count);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current.c = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
    pointerRef.current.r = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
  };

  return (
    <div className="kui-panel rounded-2xl p-4 sm:p-6">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:mb-4 sm:gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 1, label: t.sand },
              { id: 2, label: t.water },
              { id: 3, label: t.wall },
              { id: 0, label: t.erase },
            ] as { id: Material; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMaterial(m.id)}
              className={`font-mono-ui cursor-pointer rounded-lg border px-3 py-1.5 text-[11px] transition sm:px-2.5 sm:py-1 ${
                material === m.id
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-ui mr-1 text-[11px] text-[var(--text-2)]">
            {particleCount} PTS
          </span>

          {([2, 4, 7] as const).map((sz, i) => (
            <button
              key={sz}
              type="button"
              onClick={() => setBrush(sz)}
              className={`font-mono-ui cursor-pointer rounded-lg border px-2 py-1 text-[11px] transition ${
                brush === sz
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)]'
              }`}
            >
              {['S', 'M', 'L'][i]}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setInvertedGravity((v) => !v)}
            title={t.gravityTitle}
            className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition ${
              invertedGravity
                ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
            }`}
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
            {t.gravity}
          </button>

          <button
            type="button"
            onClick={() => seedHourglass(gridRef.current, shadeRef.current)}
            title={t.resetTitle}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => gridRef.current.fill(0)}
            title={t.clearTitle}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border-strong)]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            pointerRef.current.down = true;
            updatePointer(e);
          }}
          onPointerMove={updatePointer}
          onPointerUp={() => {
            pointerRef.current.down = false;
          }}
          onPointerCancel={() => {
            pointerRef.current.down = false;
          }}
          onPointerLeave={() => {
            pointerRef.current.down = false;
          }}
          className="block aspect-[4/3] w-full cursor-crosshair select-none touch-none sm:aspect-[152/80]"
          aria-label="Monochrome Falling Sand Physics Sandbox"
        />
      </div>

      <div className="font-mono-ui mt-3 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[var(--text-3)] sm:text-[11px]">
        <span>{t.hint}</span>
        <span>CELLULAR PHYSICS · {COLS}×{ROWS}</span>
      </div>
    </div>
  );
};
