import React, { useEffect, useRef } from 'react';
import type { ThemeMode } from '../types/kui';
import {
  DEFAULT_FLUID_CONFIG,
  mountFluidShader,
  type FluidShaderConfig,
  type FluidShaderController,
} from '../utils/fluidShader';

export type AmbientMode = 'grid' | 'life' | 'dots' | 'fluid';

interface AmbientBackgroundProps {
  mode: AmbientMode;
  theme: ThemeMode;
  paused?: boolean;
  fluidConfig?: FluidShaderConfig;
}

interface Beam {
  horizontal: boolean;
  lane: number;
  pos: number;
  speed: number;
  len: number;
}

/**
 * Refined site-wide monochrome background:
 * - 'grid' (default): subtle 64px architectural grid + intersection crosshairs + soft cursor glow + fine pulse beams
 * - 'life': subtle Conway's Game of Life seeded gently by cursor path
 * - 'dots': static dot-matrix (CSS only, zero canvas work)
 */
const AmbientBackgroundInner: React.FC<AmbientBackgroundProps> = ({
  mode,
  theme,
  paused = false,
  fluidConfig = DEFAULT_FLUID_CONFIG,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fluidCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fluidCtrlRef = useRef<FluidShaderController | null>(null);
  const cfgRef = useRef({ mode, theme, paused });

  useEffect(() => {
    cfgRef.current = { mode, theme, paused };
    fluidCtrlRef.current?.setPaused(paused);
  }, [mode, theme, paused]);

  // Dedicated lightweight WebGL Fluid Backdrop when mode === 'fluid'
  useEffect(() => {
    if (mode !== 'fluid') return;
    const canvas = fluidCanvasRef.current;
    if (!canvas) return;
    const ctrl = mountFluidShader(canvas, fluidConfig, theme === 'dark', true);
    fluidCtrlRef.current = ctrl;

    const onMove = (e: PointerEvent) => {
      ctrl?.setMouse(
        e.clientX / Math.max(1, window.innerWidth),
        e.clientY / Math.max(1, window.innerHeight)
      );
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      ctrl?.dispose();
      fluidCtrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (mode !== 'fluid') return;
    fluidCtrlRef.current?.updateConfig(fluidConfig, theme === 'dark', true);
  }, [mode, fluidConfig, theme]);

  useEffect(() => {
    if (mode === 'dots' || mode === 'fluid') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const LIFE_CELL = 24;
    let lifeCols = Math.max(16, Math.ceil(width / LIFE_CELL));
    let lifeRows = Math.max(12, Math.ceil(height / LIFE_CELL));
    let lifeGrid = new Uint8Array(lifeCols * lifeRows);
    let lifeNext = new Uint8Array(lifeCols * lifeRows);

    const GRID_STEP = 64;
    const cellHeat = new Map<string, number>();
    let beams: Beam[] = [];

    const seedLife = () => {
      lifeGrid = new Uint8Array(lifeCols * lifeRows);
      lifeNext = new Uint8Array(lifeCols * lifeRows);
      for (let i = 0; i < lifeGrid.length; i++) {
        if (Math.random() < 0.055) lifeGrid[i] = 1;
      }
    };

    const seedBeams = () => {
      const gCols = Math.max(4, Math.floor(width / GRID_STEP));
      const gRows = Math.max(4, Math.floor(height / GRID_STEP));
      beams = Array.from({ length: 5 }, (_, i) => {
        const horizontal = i % 2 === 0;
        return {
          horizontal,
          lane: Math.floor(Math.random() * (horizontal ? gRows : gCols)),
          pos: Math.random() * (horizontal ? width : height),
          speed: (horizontal ? 95 : 85) + Math.random() * 75,
          len: 84 + Math.random() * 70,
        };
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      lifeCols = Math.max(16, Math.ceil(width / LIFE_CELL));
      lifeRows = Math.max(12, Math.ceil(height / LIFE_CELL));
      seedLife();
      seedBeams();
    };

    resize();

    let lastSeedTime = 0;

    const onMove = (e: PointerEvent) => {
      const curMode = cfgRef.current.mode;
      if (curMode === 'grid') {
        const gc = Math.floor(e.clientX / GRID_STEP);
        const gr = Math.floor(e.clientY / GRID_STEP);
        cellHeat.set(`${gc},${gr}`, 1);
      } else if (curMode === 'life') {
        const now = performance.now();
        if (now - lastSeedTime > 55) {
          lastSeedTime = now;
          const c = Math.floor(e.clientX / LIFE_CELL);
          const r = Math.floor(e.clientY / LIFE_CELL);
          for (const [dr, dc] of [
            [0, 0],
            [0, 1],
            [1, 0],
            [-1, 1],
          ]) {
            const nr = (r + dr + lifeRows) % lifeRows;
            const nc = (c + dc + lifeCols) % lifeCols;
            if (Math.random() < 0.65) lifeGrid[nr * lifeCols + nc] = 1;
          }
        }
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });

    let rafId = 0;
    let last = performance.now();
    let lifeAccum = 0;

    const stepLife = () => {
      let alive = 0;
      for (let r = 0; r < lifeRows; r++) {
        const rUp = ((r - 1 + lifeRows) % lifeRows) * lifeCols;
        const rMid = r * lifeCols;
        const rDn = ((r + 1) % lifeRows) * lifeCols;
        for (let c = 0; c < lifeCols; c++) {
          const cL = (c - 1 + lifeCols) % lifeCols;
          const cR = (c + 1) % lifeCols;
          const n =
            lifeGrid[rUp + cL] + lifeGrid[rUp + c] + lifeGrid[rUp + cR] +
            lifeGrid[rMid + cL] + lifeGrid[rMid + cR] +
            lifeGrid[rDn + cL] + lifeGrid[rDn + c] + lifeGrid[rDn + cR];
          const cur = lifeGrid[rMid + c];
          const nxt = cur ? (n === 2 || n === 3 ? 1 : 0) : n === 3 ? 1 : 0;
          lifeNext[rMid + c] = nxt;
          alive += nxt;
        }
      }
      const swap = lifeGrid;
      lifeGrid = lifeNext;
      lifeNext = swap;
      if (alive < 12) seedLife();
    };

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      const { mode: curMode, theme: curTheme, paused: isPaused } = cfgRef.current;
      if (document.hidden || isPaused) {
        last = now;
        return;
      }

      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const isLight = curTheme === 'light';

      if (curMode === 'grid') {
        ctx.clearRect(0, 0, width, height);

        // Ultra-subtle architectural grid
        ctx.fillStyle = isLight ? 'rgba(24, 24, 27, 0.042)' : 'rgba(247, 248, 250, 0.048)';
        for (let x = 0; x < width; x += GRID_STEP) ctx.fillRect(x, 0, 1, height);
        for (let y = 0; y < height; y += GRID_STEP) ctx.fillRect(0, y, width, 1);

        // Crisp subtle intersection marks every 2 cells
        ctx.fillStyle = isLight ? 'rgba(24, 24, 27, 0.11)' : 'rgba(247, 248, 250, 0.12)';
        for (let x = GRID_STEP; x < width; x += GRID_STEP * 2) {
          for (let y = GRID_STEP; y < height; y += GRID_STEP * 2) {
            ctx.fillRect(x - 2, y, 5, 1);
            ctx.fillRect(x, y - 2, 1, 5);
          }
        }

        // Soft decaying hover cells
        for (const [key, heat] of cellHeat) {
          const nextHeat = heat - dt * 1.1;
          if (nextHeat <= 0.02) {
            cellHeat.delete(key);
            continue;
          }
          cellHeat.set(key, nextHeat);
          const [gc, gr] = key.split(',').map(Number);
          ctx.fillStyle = isLight
            ? `rgba(24, 24, 27, ${(nextHeat * 0.06).toFixed(3)})`
            : `rgba(247, 248, 250, ${(nextHeat * 0.075).toFixed(3)})`;
          ctx.fillRect(gc * GRID_STEP + 1, gr * GRID_STEP + 1, GRID_STEP - 1, GRID_STEP - 1);
        }

        // Fine 1px monochrome data pulse beams
        const gCols = Math.max(4, Math.floor(width / GRID_STEP));
        const gRows = Math.max(4, Math.floor(height / GRID_STEP));
        for (const b of beams) {
          b.pos += b.speed * dt;
          const limit = b.horizontal ? width + b.len : height + b.len;
          if (b.pos > limit) {
            b.pos = -b.len;
            b.lane = Math.floor(Math.random() * (b.horizontal ? gRows : gCols));
          }
          const grad = b.horizontal
            ? ctx.createLinearGradient(b.pos - b.len, 0, b.pos, 0)
            : ctx.createLinearGradient(0, b.pos - b.len, 0, b.pos);
          const headColor = isLight ? 'rgba(24,24,27,0.3)' : 'rgba(247,248,250,0.38)';
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, headColor);
          ctx.fillStyle = grad;
          if (b.horizontal) {
            ctx.fillRect(b.pos - b.len, b.lane * GRID_STEP, b.len, 1);
          } else {
            ctx.fillRect(b.lane * GRID_STEP, b.pos - b.len, 1, b.len);
          }
        }
      } else if (curMode === 'life') {
        lifeAccum += dt;
        if (lifeAccum >= 0.24) {
          lifeAccum = 0;
          stepLife();
          ctx.clearRect(0, 0, width, height);
          ctx.fillStyle = isLight ? 'rgba(24, 24, 27, 0.075)' : 'rgba(255, 255, 255, 0.11)';
          for (let r = 0; r < lifeRows; r++) {
            const off = r * lifeCols;
            const y = r * LIFE_CELL + 4;
            for (let c = 0; c < lifeCols; c++) {
              if (lifeGrid[off + c]) {
                ctx.fillRect(c * LIFE_CELL + 4, y, LIFE_CELL - 8, LIFE_CELL - 8);
              }
            }
          }
        }
      }
    };

    if (mode === 'life') {
      const isLight = theme === 'light';
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = isLight ? 'rgba(24, 24, 27, 0.075)' : 'rgba(255, 255, 255, 0.11)';
      for (let r = 0; r < lifeRows; r++) {
        const off = r * lifeCols;
        const y = r * LIFE_CELL + 4;
        for (let c = 0; c < lifeCols; c++) {
          if (lifeGrid[off + c]) ctx.fillRect(c * LIFE_CELL + 4, y, LIFE_CELL - 8, LIFE_CELL - 8);
        }
      }
    }

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, [mode, theme]);

  if (mode === 'dots') return null;

  if (mode === 'fluid') {
    return (
      <canvas
        ref={fluidCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};

export const AmbientBackground = React.memo(AmbientBackgroundInner);
