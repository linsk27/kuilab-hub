import React, { useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../../types/kui';

type ScopeMode = 'wave' | 'lissajous' | 'spectrum';
type WaveShape = 'sine' | 'triangle' | 'saw' | 'pulse';

const W = 520;
const H = 300;

function sampleWave(shape: WaveShape, phase: number): number {
  const norm = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const t = norm / (Math.PI * 2);
  if (shape === 'sine') return Math.sin(phase);
  if (shape === 'triangle') return 1 - 4 * Math.abs(Math.round(t - 0.25) - (t - 0.25));
  if (shape === 'saw') return 2 * (t - Math.floor(t + 0.5));
  return t < 0.5 ? 0.85 : -0.85;
}

export const XyOscilloscope: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<ScopeMode>('lissajous');
  const [shape, setShape] = useState<WaveShape>('sine');
  const [xy, setXy] = useState({ x: 0.42, y: 0.58 });
  const draggingRef = useRef(false);

  const stateRef = useRef({ theme, mode, shape, xy });
  useEffect(() => {
    stateRef.current = { theme, mode, shape, xy };
  }, [theme, mode, shape, xy]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      const { theme: th, mode: m, shape: sh, xy: pos } = stateRef.current;
      const isLight = th === 'light';
      const bg = isLight ? '#f4f5f7' : '#1e2026';
      const grid = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.09)';
      const fg = isLight ? '#18181b' : '#f7f8fa';
      const ghost = isLight ? 'rgba(24,24,27,0.22)' : 'rgba(247,248,250,0.24)';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Instrument graticule grid
      ctx.fillStyle = grid;
      for (let x = 52; x < W; x += 52) ctx.fillRect(x, 0, 1, H);
      for (let y = 50; y < H; y += 50) ctx.fillRect(0, y, W, 1);

      const freq = 1.5 + pos.x * 8.5;
      const mod = 0.25 + pos.y * 4.5;

      if (m === 'wave') {
        // Ghost harmonic trace
        ctx.strokeStyle = ghost;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let px = 0; px <= W; px += 3) {
          const u = px / W;
          const y =
            H * 0.5 +
            sampleWave(sh, u * Math.PI * 2 * freq * 1.5 - t * 3.2) * (H * 0.22) *
              Math.cos(u * Math.PI * mod + t);
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.stroke();

        // Main carrier trace
        ctx.strokeStyle = fg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let px = 0; px <= W; px += 2) {
          const u = px / W;
          const env = 0.45 + 0.55 * Math.sin(u * Math.PI);
          const fm = Math.sin(u * Math.PI * 2 * mod + t * 2.1) * (pos.y * 2.4);
          const y =
            H * 0.5 +
            sampleWave(sh, u * Math.PI * 2 * freq + fm - t * 4.5) * (H * 0.34) * env;
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.stroke();
      } else if (m === 'lissajous') {
        const a = Math.round(1 + pos.x * 6);
        const b = Math.round(1 + pos.y * 6);
        const delta = t * 1.15;
        const cx = W * 0.5;
        const cy = H * 0.5;
        const rx = W * 0.34;
        const ry = H * 0.38;

        ctx.strokeStyle = ghost;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i <= 260; i++) {
          const ang = (i / 260) * Math.PI * 2;
          const x = cx + sampleWave(sh, a * ang + delta * 0.6) * rx * 0.78;
          const y = cy + sampleWave(sh, b * ang) * ry * 0.78;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = fg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 320; i++) {
          const ang = (i / 320) * Math.PI * 2;
          const x = cx + sampleWave(sh, a * ang + delta) * rx;
          const y = cy + sampleWave(sh, b * ang) * ry;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Spectrum bar analyzer
        const bars = 36;
        const gap = 4;
        const bw = (W - 40 - gap * (bars - 1)) / bars;
        for (let i = 0; i < bars; i++) {
          const u = i / (bars - 1);
          const dist = Math.abs(u - pos.x);
          const peak = Math.exp(-dist * dist * (12 + pos.y * 28));
          const ripple =
            0.22 +
            0.22 * Math.abs(sampleWave(sh, u * freq * 3 + t * 3.5)) +
            peak * (0.55 + pos.y * 0.35);
          const bh = Math.max(6, Math.min(H - 44, ripple * (H - 52)));
          const x = 20 + i * (bw + gap);
          const y = H - 20 - bh;
          ctx.fillStyle = fg;
          ctx.globalAlpha = 0.28 + Math.min(0.72, bh / (H - 44));
          ctx.fillRect(x, y, bw, bh);
        }
        ctx.globalAlpha = 1;
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const updateXy = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    setXy({ x, y });
  };

  const hz = Math.round(110 + xy.x * 770);
  const ratioA = Math.round(1 + xy.x * 6);
  const ratioB = Math.round(1 + xy.y * 6);

  return (
    <div className="kui-panel rounded-2xl p-5 sm:p-6">
      {/* Top Controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'lissajous', label: '李萨如轨迹' },
              { id: 'wave', label: 'FM 波形' },
              { id: 'spectrum', label: '频谱柱' },
            ] as { id: ScopeMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition ${
                mode === m.id
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['sine', 'triangle', 'saw', 'pulse'] as WaveShape[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setShape(s)}
              className={`font-mono-ui cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] uppercase transition ${
                shape === s
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Dual Instrument Panel: Oscilloscope + XY Pad */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-[var(--border-strong)] md:col-span-8">
          <canvas
            ref={canvasRef}
            style={{ width: '100%', aspectRatio: `${W} / ${H}` }}
            className="block"
            aria-label="Monochrome Oscilloscope Display"
          />
        </div>

        <div className="flex flex-col justify-between gap-3 md:col-span-4">
          {/* Interactive XY Matrix Pad */}
          <div
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateXy(e);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) updateXy(e);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            className="bg-dot-matrix relative aspect-square w-full cursor-crosshair select-none overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] touch-none"
          >
            {/* Crosshair lines */}
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-[var(--border-strong)]"
              style={{ left: `${xy.x * 100}%` }}
            />
            <div
              className="pointer-events-none absolute inset-x-0 h-px bg-[var(--border-strong)]"
              style={{ top: `${(1 - xy.y) * 100}%` }}
            />
            {/* Reticle puck */}
            <div
              className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--invert-bg)] bg-[var(--bg)] shadow-md"
              style={{ left: `${xy.x * 100}%`, top: `${(1 - xy.y) * 100}%` }}
            />
            <span className="font-mono-ui pointer-events-none absolute left-2.5 top-2 text-[10px] text-[var(--text-3)]">
              XY PAD
            </span>
          </div>

          <div className="font-mono-ui grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] p-2.5 text-center text-[10.5px]">
            <div>
              <div className="text-[var(--text-3)]">FREQ</div>
              <div className="mt-0.5 font-semibold text-[var(--text)]">{hz}Hz</div>
            </div>
            <div>
              <div className="text-[var(--text-3)]">RATIO</div>
              <div className="mt-0.5 font-semibold text-[var(--text)]">
                {ratioA}:{ratioB}
              </div>
            </div>
            <div>
              <div className="text-[var(--text-3)]">MOD</div>
              <div className="mt-0.5 font-semibold text-[var(--text)]">
                {Math.round(xy.y * 100)}%
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
