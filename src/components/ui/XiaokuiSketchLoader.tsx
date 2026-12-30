import React, { useEffect, useRef } from 'react';
import type { LangCode } from '../../types/kui';

interface XiaokuiSketchLoaderProps {
  variant?: 'full' | 'compact' | 'mini';
  lang?: LangCode;
  label?: string;
  className?: string;
}

const DEFAULT_LABELS: Record<LangCode, string> = {
  zh: '小葵正在往墙上画图中…',
  en: 'Kui-chan is painting…',
  ja: '小葵がお絵かき中…',
  fr: 'Kui-chan peint sur le mur…',
};

const CUTOUT_URL = '/xiaokui-cutout.png';

// Shared preloaded transparent PNG singleton so every loader renders on Frame 1
let sharedImg: HTMLImageElement | null = null;
let sharedReady = false;
const readyListeners = new Set<() => void>();

function ensureCutoutSprite(onReady: () => void): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedImg) {
    const img = new Image();
    img.decoding = 'async';
    img.src = CUTOUT_URL;
    img.onload = () => {
      sharedReady = true;
      readyListeners.forEach((fn) => fn());
      readyListeners.clear();
    };
    sharedImg = img;
  }
  if (sharedReady && sharedImg.naturalWidth > 0) {
    onReady();
  } else {
    readyListeners.add(onReady);
  }
  return sharedImg;
}

interface ShardSpec {
  phase: number;
  speed: number;
  u: number;
  driftX: number;
  driftY: number;
  size: number;
  kind: 'star' | 'poly';
}

const SHARDS: ShardSpec[] = [
  { phase: 0.0, speed: 0.54, u: 0.05, driftX: -0.05, driftY: -0.14, size: 7.5, kind: 'star' },
  { phase: 0.2, speed: 0.45, u: 0.22, driftX: -0.04, driftY: -0.11, size: 6.2, kind: 'poly' },
  { phase: 0.42, speed: 0.5, u: 0.42, driftX: -0.03, driftY: -0.13, size: 7.8, kind: 'star' },
  { phase: 0.64, speed: 0.43, u: 0.64, driftX: -0.04, driftY: -0.1, size: 6.4, kind: 'poly' },
  { phase: 0.81, speed: 0.48, u: 0.82, driftX: -0.03, driftY: -0.12, size: 5.8, kind: 'star' },
  { phase: 0.31, speed: 0.41, u: 0.52, driftX: 0.01, driftY: 0.1, size: 5.6, kind: 'poly' },
];

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  isDark: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  const inner = r * 0.28;
  for (let i = 0; i < 8; i++) {
    const rad = (i * Math.PI) / 4;
    const dist = i % 2 === 0 ? r : inner;
    const px = Math.cos(rad) * dist;
    const py = Math.sin(rad) * dist;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = isDark
    ? `rgba(255, 224, 146, ${alpha})`
    : `rgba(217, 146, 30, ${alpha})`;
  ctx.shadowColor = isDark ? 'rgba(255, 206, 108, 0.85)' : 'rgba(217, 146, 30, 0.45)';
  ctx.shadowBlur = isDark ? 10 : 6;
  ctx.fill();
  ctx.restore();
}

function drawPolyShard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number,
  isDark: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.68, 0);
  ctx.lineTo(0, r * 0.88);
  ctx.closePath();
  ctx.fillStyle = isDark
    ? `rgba(255, 236, 190, ${alpha * 0.72})`
    : `rgba(232, 169, 64, ${alpha * 0.58})`;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(-r * 0.68, 0);
  ctx.lineTo(0, r * 0.88);
  ctx.closePath();
  ctx.fillStyle = isDark
    ? `rgba(220, 226, 240, ${alpha * 0.36})`
    : `rgba(82, 86, 98, ${alpha * 0.28})`;
  ctx.fill();

  ctx.strokeStyle = isDark
    ? `rgba(255, 255, 255, ${alpha * 0.65})`
    : `rgba(40, 44, 52, ${alpha * 0.36})`;
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.restore();
}

/**
 * Transparent-Background Cutout Xiaokui (小葵) Painting Directly onto the Real Webpage Wall.
 * Zero dark box or background rectangle — Xiaokui stands directly on the live UI surface
 * and paints luminous golden starlight strokes & floating low-poly shards onto the page itself.
 */
export const XiaokuiSketchLoader: React.FC<XiaokuiSketchLoaderProps> = ({
  variant = 'compact',
  lang = 'zh',
  label,
  className = '',
}) => {
  const caption = label || DEFAULT_LABELS[lang] || DEFAULT_LABELS.zh;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (variant === 'mini') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    let lastW = 0;
    let lastH = 0;

    const img = ensureCutoutSprite(() => {});

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(120, Math.round(rect.width));
      const h = Math.max(90, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== lastW || h !== lastH) {
        lastW = w;
        lastH = h;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return { w, h };
    };

    const draw = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;

      const { w, h } = syncSize();
      const t = now * 0.001;
      const isDark =
        typeof document === 'undefined' ||
        document.documentElement.getAttribute('data-theme') !== 'light';

      // 100% transparent canvas — real webpage/grid shows right through!
      ctx.clearRect(0, 0, w, h);

      // Compute Xiaokui cutout placement on the right foreground
      const aspect = img && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 0.742;
      const spriteH = Math.min(h * 0.84, w * 0.56);
      const spriteW = spriteH * aspect;

      const bobY = Math.sin(t * 3.1) * 3.2;
      const swayX = Math.cos(t * 1.9) * 2.2;
      const rockAngle = Math.sin(t * 2.6) * 0.032;

      const cx = Math.min(w * 0.74, w - spriteW * 0.54) + swayX;
      const bottomY = h * 0.93;

      // Exact tip of Xiaokui's raised paintbrush (leftmost top corner of cutout: ~0.018, 0.178)
      const relTipX = (0.018 - 0.5) * spriteW;
      const relTipY = (0.178 - 1.0) * spriteH;
      const cosA = Math.cos(rockAngle);
      const sinA = Math.sin(rockAngle);
      const brushX = cx + relTipX * cosA - relTipY * sinA;
      const brushY = bottomY + bobY + relTipX * sinA + relTipY * cosA;

      // Wall ribbon target path sweeping left across the transparent wall from her brush tip
      const p0x = brushX;
      const p0y = brushY;
      const p1x = Math.max(w * 0.08, brushX - w * 0.18);
      const p1y = Math.min(h * 0.78, brushY + h * 0.36);
      const p2x = Math.max(w * 0.05, brushX - w * 0.42);
      const p2y = Math.max(h * 0.16, brushY + h * 0.02);
      const p3x = Math.max(w * 0.04, brushX - w * 0.56);
      const p3y = Math.min(h * 0.72, brushY + h * 0.28);

      const sampleCurve = (u: number): [number, number] => {
        const inv = 1 - u;
        const x =
          inv * inv * inv * p0x +
          3 * inv * inv * u * p1x +
          3 * inv * u * u * p2x +
          u * u * u * p3x;
        const y =
          inv * inv * inv * p0y +
          3 * inv * inv * u * p1y +
          3 * inv * u * u * p2y +
          u * u * u * p3y;
        return [x, y];
      };

      // 1. Subtle painted translucent wall ribbon (base stroke drawn right onto the page)
      const cycle = (t * 0.52) % 1.35;
      const drawProgress = Math.min(1, cycle / 0.92);
      const fadeOut = cycle > 1.08 ? Math.max(0, 1 - (cycle - 1.08) / 0.27) : 1;

      if (drawProgress > 0.02 && fadeOut > 0.02) {
        const steps = 28;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = (drawProgress * i) / steps;
          const [rx, ry] = sampleCurve(u);
          const ripple = Math.sin(t * 4 + u * 8) * 1.6;
          if (i === 0) ctx.moveTo(rx, ry + ripple);
          else ctx.lineTo(rx, ry + ripple);
        }
        const grad = ctx.createLinearGradient(p0x, p0y, p3x, p3y);
        if (isDark) {
          grad.addColorStop(0, `rgba(255, 240, 195, ${0.92 * fadeOut})`);
          grad.addColorStop(0.55, `rgba(255, 206, 108, ${0.62 * fadeOut})`);
          grad.addColorStop(1, `rgba(255, 206, 108, ${0.06 * fadeOut})`);
        } else {
          grad.addColorStop(0, `rgba(217, 146, 30, ${0.88 * fadeOut})`);
          grad.addColorStop(0.55, `rgba(235, 172, 62, ${0.52 * fadeOut})`);
          grad.addColorStop(1, `rgba(217, 146, 30, ${0.05 * fadeOut})`);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2.6, h * 0.024);
        ctx.lineCap = 'round';
        ctx.shadowColor = isDark ? 'rgba(255, 204, 102, 0.8)' : 'rgba(217, 146, 30, 0.35)';
        ctx.shadowBlur = isDark ? 14 : 8;
        ctx.stroke();

        // Secondary delicate parallel filament stroke
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = (drawProgress * i) / steps;
          const [rx, ry] = sampleCurve(u);
          const offset = 6 + Math.sin(u * Math.PI) * 5;
          if (i === 0) ctx.moveTo(rx, ry + offset);
          else ctx.lineTo(rx, ry + offset);
        }
        ctx.lineWidth = Math.max(1.2, h * 0.009);
        ctx.strokeStyle = isDark
          ? `rgba(255, 246, 220, ${0.42 * fadeOut})`
          : `rgba(180, 120, 22, ${0.32 * fadeOut})`;
        ctx.stroke();
        ctx.restore();

        // Prominent painted 4-point star emblem pulsing above the curve
        if (drawProgress > 0.35) {
          const [starCx, starCy] = sampleCurve(0.42);
          const starAlpha = Math.min(1, (drawProgress - 0.35) / 0.25) * fadeOut;
          const starSize = Math.max(10, h * 0.075) * (0.9 + 0.14 * Math.sin(t * 4.5));
          drawStar(ctx, starCx, starCy - h * 0.11, starSize, starAlpha * 0.92, isDark);
        }
      }

      // 2. Floating low-poly diamond shards & sparkles streaming off the wall stroke
      for (const s of SHARDS) {
        const life = (t * s.speed + s.phase) % 1;
        const alpha = Math.sin(life * Math.PI);
        if (alpha <= 0.02) continue;
        const [bx, by] = sampleCurve(s.u);
        const sx = bx + s.driftX * w * life;
        const sy = by + s.driftY * h * life;
        const scale = Math.max(0.7, h / 220) * (0.75 + 0.35 * alpha);
        if (s.kind === 'star') {
          drawStar(ctx, sx, sy, s.size * scale, alpha * 0.9, isDark);
        } else {
          drawPolyShard(ctx, sx, sy, s.size * scale, t * 1.5 + s.phase * 5, alpha * 0.85, isDark);
        }
      }

      // 3. Soft contact shadow under Xiaokui's sneakers (gives grounded 3D depth on the transparent surface)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        cx,
        bottomY - 2,
        spriteW * 0.28 * (1 - bobY * 0.012),
        Math.max(3.5, spriteH * 0.032),
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.34)' : 'rgba(17, 17, 19, 0.13)';
      ctx.fill();
      ctx.restore();

      // 4. Render crisp transparent Xiaokui cutout sprite with subtle sway around her feet
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.translate(cx, bottomY + bobY);
        ctx.rotate(rockAngle);
        ctx.drawImage(img, -spriteW * 0.5, -spriteH, spriteW, spriteH);
        ctx.restore();
      }

      // 5. Warm brush-tip glow right on top of the raised brush bristle
      const tipPulse = 0.65 + 0.35 * Math.sin(t * 4.8);
      const tipRadius = Math.max(14, spriteW * 0.15);
      const tipGlow = ctx.createRadialGradient(brushX, brushY, 1, brushX, brushY, tipRadius);
      tipGlow.addColorStop(
        0,
        isDark
          ? `rgba(255, 236, 175, ${0.72 * tipPulse})`
          : `rgba(235, 165, 42, ${0.58 * tipPulse})`
      );
      tipGlow.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = tipGlow;
      ctx.beginPath();
      ctx.arc(brushX, brushY, tipRadius, 0, Math.PI * 2);
      ctx.fill();
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [variant]);

  if (variant === 'mini') {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-transparent ${className}`}
        aria-label={caption}
      >
        <img
          src={CUTOUT_URL}
          alt={caption}
          className="h-[88%] w-auto object-contain drop-shadow-sm"
        />
      </div>
    );
  }

  if (variant === 'full') {
    return (
      <div
        className={`flex w-full flex-col items-center justify-center gap-2 px-4 py-6 select-none ${className}`}
        role="status"
        aria-label={caption}
      >
        <div className="relative aspect-[16/9] w-full max-w-[380px]">
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-3.5 py-1 backdrop-blur-md">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-400" />
          </span>
          <span className="font-mono-ui ai-shimmer text-[11px] tracking-[0.12em]">
            {caption}
          </span>
        </div>
      </div>
    );
  }

  // Compact variant: transparent cutout Xiaokui painting directly onto the card cover slot
  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-transparent select-none ${className}`}
      role="status"
      aria-label={caption}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-2.5 left-3">
        <span className="font-mono-ui inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-2.5 py-0.5 text-[10px] tracking-[0.08em] text-[var(--text-2)] backdrop-blur-md">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
          <span>{caption}</span>
        </span>
      </div>
    </div>
  );
};
