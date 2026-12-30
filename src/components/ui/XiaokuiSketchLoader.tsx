import React, { useEffect, useRef } from 'react';
import type { LangCode } from '../../types/kui';

interface XiaokuiSketchLoaderProps {
  variant?: 'full' | 'compact' | 'mini';
  lang?: LangCode;
  label?: string;
  className?: string;
}

const DEFAULT_LABELS: Record<LangCode, string> = {
  zh: '小葵正在努力画图中…',
  en: 'Kui-chan is sketching…',
  ja: '小葵がお絵かき中…',
  fr: 'Kui-chan dessine…',
};

const TEXTURE_URL = '/xiaokui-sketch.jpg';

// Shared preloaded image singleton so every loader instance renders on Frame 1
let sharedImg: HTMLImageElement | null = null;
let sharedReady = false;
const readyListeners = new Set<() => void>();

function ensureXiaokuiTexture(onReady: () => void): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedImg) {
    const img = new Image();
    img.decoding = 'async';
    img.src = TEXTURE_URL;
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

// Low-poly perimeter crystal facets (normalized 0..1 coordinates) for 3D sculptural depth
const POLY_FACETS: [number, number][][] = [
  [[0, 0], [0.22, 0], [0.11, 0.24]],
  [[0, 0], [0.11, 0.24], [0, 0.38]],
  [[0.22, 0], [0.36, 0], [0.11, 0.24]],
  [[0, 0.62], [0.13, 0.8], [0, 1]],
  [[0, 1], [0.13, 0.8], [0.24, 1]],
  [[0.78, 0], [1, 0], [0.89, 0.22]],
  [[1, 0], [1, 0.36], [0.89, 0.22]],
  [[0.88, 0.76], [1, 0.64], [1, 1]],
  [[0.76, 1], [0.88, 0.76], [1, 1]],
];

interface SparkleShard {
  phase: number;
  speed: number;
  ox: number;
  oy: number;
  driftX: number;
  driftY: number;
  size: number;
  kind: 'star' | 'poly';
}

const SHARDS: SparkleShard[] = [
  { phase: 0.0, speed: 0.52, ox: 0.385, oy: 0.495, driftX: -0.025, driftY: -0.14, size: 7.5, kind: 'star' },
  { phase: 0.28, speed: 0.44, ox: 0.365, oy: 0.455, driftX: -0.045, driftY: -0.12, size: 5.5, kind: 'poly' },
  { phase: 0.54, speed: 0.58, ox: 0.41, oy: 0.47, driftX: 0.018, driftY: -0.15, size: 6.2, kind: 'star' },
  { phase: 0.76, speed: 0.48, ox: 0.34, oy: 0.53, driftX: -0.03, driftY: -0.11, size: 6.0, kind: 'poly' },
  { phase: 0.14, speed: 0.38, ox: 0.28, oy: 0.58, driftX: -0.02, driftY: -0.09, size: 5.2, kind: 'poly' },
  { phase: 0.64, speed: 0.41, ox: 0.425, oy: 0.42, driftX: 0.025, driftY: -0.1, size: 4.8, kind: 'star' },
];

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number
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
  ctx.fillStyle = `rgba(255, 224, 150, ${alpha})`;
  ctx.shadowColor = 'rgba(255, 206, 108, 0.9)';
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.restore();
}

function drawLowPolyShard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // Left bright facet
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.68, 0);
  ctx.lineTo(0, r * 0.85);
  ctx.closePath();
  ctx.fillStyle = `rgba(255, 240, 205, ${alpha * 0.72})`;
  ctx.fill();
  // Right shaded facet
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(-r * 0.68, 0);
  ctx.lineTo(0, r * 0.85);
  ctx.closePath();
  ctx.fillStyle = `rgba(220, 226, 240, ${alpha * 0.42})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.65})`;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

/**
 * Dimensional Polygonal Canvas + Cel-Shaded 2D Anime Xiaokui Texture Loader.
 * Renders the generated Xiaokui easel artwork inside a chamfered low-poly canvas frame
 * with real-time faceted rim lighting, 2.5D breathing parallax, and glowing brush-tip magic.
 */
export const XiaokuiSketchLoader: React.FC<XiaokuiSketchLoaderProps> = ({
  variant = 'compact',
  lang = 'zh',
  label,
  className = '',
}) => {
  const caption = label || DEFAULT_LABELS[lang] || DEFAULT_LABELS.zh;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (variant === 'mini') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    let lastWidth = 0;
    let lastHeight = 0;

    const img = ensureXiaokuiTexture(() => {
      // image ready; next rAF draws immediately
    });

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(120, Math.round(rect.width));
      const h = Math.max(90, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== lastWidth || h !== lastHeight) {
        lastWidth = w;
        lastHeight = h;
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

      // 1. Deep graphite studio base
      const baseGrad = ctx.createLinearGradient(0, 0, w, h);
      baseGrad.addColorStop(0, '#2a2d34');
      baseGrad.addColorStop(0.55, '#343841');
      baseGrad.addColorStop(1, '#23262c');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Render 2D cel-shaded Xiaokui anime texture with gentle 2.5D breathing & cursor parallax
      if (img && img.complete && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = w / h;
        const breath = 1.03 + Math.sin(t * 1.45) * 0.012;

        let drawW: number;
        let drawH: number;
        if (boxAspect > imgAspect) {
          drawW = w * breath;
          drawH = drawW / imgAspect;
        } else {
          drawH = h * breath;
          drawW = drawH * imgAspect;
        }

        const panX = pointerRef.current.x * -7 + Math.sin(t * 0.9) * 2.2;
        const panY = pointerRef.current.y * -5 + Math.cos(t * 1.2) * 1.8;
        const dx = (w - drawW) * 0.5 + panX;
        const dy = (h - drawH) * 0.5 + panY;

        ctx.drawImage(img, dx, dy, drawW, drawH);

        // 3. Animated glowing brush-tip light + easel shimmer right at Xiaokui's paintbrush tip
        const brushX = dx + drawW * 0.395;
        const brushY = dy + drawH * 0.502;
        const pulse = 0.65 + 0.35 * Math.sin(t * 4.2);

        const tipGlow = ctx.createRadialGradient(
          brushX,
          brushY,
          1,
          brushX,
          brushY,
          Math.max(22, drawW * 0.075)
        );
        tipGlow.addColorStop(0, `rgba(255, 224, 140, ${0.52 * pulse})`);
        tipGlow.addColorStop(0.45, `rgba(255, 198, 92, ${0.22 * pulse})`);
        tipGlow.addColorStop(1, 'rgba(255, 198, 92, 0)');
        ctx.fillStyle = tipGlow;
        ctx.beginPath();
        ctx.arc(brushX, brushY, Math.max(22, drawW * 0.075), 0, Math.PI * 2);
        ctx.fill();

        // Live glowing golden stroke arc flowing off the paintbrush across the easel
        ctx.save();
        ctx.strokeStyle = `rgba(255, 228, 158, ${0.42 + 0.35 * Math.sin(t * 3.4)})`;
        ctx.lineWidth = Math.max(1.5, drawW * 0.0032);
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(255, 204, 102, 0.85)';
        ctx.shadowBlur = 9;
        const waveShift = Math.sin(t * 2.6) * drawW * 0.012;
        ctx.beginPath();
        ctx.moveTo(dx + drawW * 0.31, dy + drawH * 0.53);
        ctx.quadraticCurveTo(
          dx + drawW * 0.355,
          dy + drawH * 0.485 + waveShift,
          brushX,
          brushY
        );
        ctx.stroke();
        ctx.restore();

        // Floating 3D low-poly shards & golden sparkles rising from brush tip
        for (const s of SHARDS) {
          const life = (t * s.speed + s.phase) % 1;
          const alpha = Math.sin(life * Math.PI);
          if (alpha <= 0.02) continue;
          const sx = dx + drawW * (s.ox + s.driftX * life + Math.sin(t * 2 + s.phase * 6) * 0.006);
          const sy = dy + drawH * (s.oy + s.driftY * life);
          const scale = (drawW / 460) * (0.75 + 0.35 * alpha);
          if (s.kind === 'star') {
            drawFourPointStar(ctx, sx, sy, s.size * scale, alpha * 0.92);
          } else {
            drawLowPolyShard(ctx, sx, sy, s.size * scale, t * 1.4 + s.phase * 5, alpha * 0.85);
          }
        }
      }

      // 4. Dynamic Low-Poly Perimeter Crystal Facets (catches orbiting virtual 3D studio light)
      const lightX = 0.5 + Math.cos(t * 0.95) * 0.55;
      const lightY = 0.5 + Math.sin(t * 0.75) * 0.55;
      for (let i = 0; i < POLY_FACETS.length; i++) {
        const tri = POLY_FACETS[i];
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
        const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const dist = Math.hypot(cx - lightX, cy - lightY);
        const lum = Math.max(0, 1 - dist * 0.95);

        ctx.beginPath();
        ctx.moveTo(tri[0][0] * w, tri[0][1] * h);
        ctx.lineTo(tri[1][0] * w, tri[1][1] * h);
        ctx.lineTo(tri[2][0] * w, tri[2][1] * h);
        ctx.closePath();

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.015 + lum * 0.075).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.05 + lum * 0.14).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // 5. Diagonal Specular Gloss Sweep across the polygonal stage
      const sweepPos = ((t * 0.42) % 1.8) - 0.4;
      const sx = sweepPos * w;
      const gloss = ctx.createLinearGradient(sx - w * 0.18, 0, sx + w * 0.18, h * 0.45);
      gloss.addColorStop(0, 'rgba(255,255,255,0)');
      gloss.addColorStop(0.5, 'rgba(255,255,255,0.065)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(0, 0, w, h);

      // 6. Crisp Inner Chamfered Polygonal Wireframe Rim
      const cut = Math.min(16, Math.round(Math.min(w, h) * 0.08));
      ctx.beginPath();
      ctx.moveTo(cut + 1, 1);
      ctx.lineTo(w - cut - 1, 1);
      ctx.lineTo(w - 1, cut + 1);
      ctx.lineTo(w - 1, h - cut - 1);
      ctx.lineTo(w - cut - 1, h - 1);
      ctx.lineTo(cut + 1, h - 1);
      ctx.lineTo(1, h - cut - 1);
      ctx.lineTo(1, cut + 1);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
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
        className={`relative h-full w-full overflow-hidden bg-[#2b2e35] ${className}`}
        aria-label={caption}
      >
        <img
          src={TEXTURE_URL}
          alt={caption}
          className="h-full w-full scale-110 object-cover object-center opacity-90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-amber-200/15"
        />
      </div>
    );
  }

  const polyClipStyle: React.CSSProperties = {
    clipPath:
      'polygon(16px 0%, calc(100% - 16px) 0%, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0% calc(100% - 16px), 0% 16px)',
  };

  if (variant === 'full') {
    return (
      <div
        className={`flex w-full flex-col items-center justify-center gap-3.5 px-4 py-7 select-none ${className}`}
        role="status"
        aria-label={caption}
      >
        {/* Sculptural 3D Chamfered Polygonal Canvas Frame */}
        <div
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            pointerRef.current = {
              x: ((e.clientX - r.left) / r.width - 0.5) * 2,
              y: ((e.clientY - r.top) / r.height - 0.5) * 2,
            };
          }}
          onPointerLeave={() => {
            pointerRef.current = { x: 0, y: 0 };
          }}
          className="relative aspect-[16/9] w-full max-w-[368px] drop-shadow-[0_18px_36px_rgba(0,0,0,0.34)]"
        >
          <div style={polyClipStyle} className="relative h-full w-full overflow-hidden bg-[#2b2e35]">
            <canvas ref={canvasRef} className="block h-full w-full" />
          </div>
        </div>

        {/* Frosted Status Pill */}
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1 shadow-xs backdrop-blur-md">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-300" />
          </span>
          <span className="font-mono-ui ai-shimmer text-[11px] tracking-[0.12em]">
            {caption}
          </span>
        </div>
      </div>
    );
  }

  // Compact variant: fills cover card containers edge-to-edge with dimensional polygonal texture canvas
  return (
    <div
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: ((e.clientX - r.left) / r.width - 0.5) * 2,
          y: ((e.clientY - r.top) / r.height - 0.5) * 2,
        };
      }}
      onPointerLeave={() => {
        pointerRef.current = { x: 0, y: 0 };
      }}
      className={`relative h-full w-full overflow-hidden bg-[#2b2e35] select-none ${className}`}
      role="status"
      aria-label={caption}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center px-3">
        <span className="font-mono-ui inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/52 px-2.5 py-0.5 text-[10px] tracking-[0.1em] text-white/90 backdrop-blur-md">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
          <span>{caption}</span>
        </span>
      </div>
    </div>
  );
};
