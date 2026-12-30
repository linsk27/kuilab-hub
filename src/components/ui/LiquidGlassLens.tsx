import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, X } from 'lucide-react';
import type { LangCode } from '../../types/kui';
import { sfx } from '../../utils/sfx';

interface LiquidGlassLensProps {
  open: boolean;
  lang: LangCode;
  onClose: () => void;
}

const LENS_COPY: Record<LangCode, { follow: string; free: string; close: string }> = {
  zh: { follow: '随动', free: '自由拖', close: '关闭透镜' },
  en: { follow: 'Follow', free: 'Drag', close: 'Close Lens' },
  ja: { follow: '追従', free: 'ドラッグ', close: 'レンズを閉じる' },
  fr: { follow: 'Suivre', free: 'Glisser', close: 'Fermer' },
};

/**
 * Generates an inline SVG radial barrel-distortion displacement map (148x148)
 * so Chromium/WebKit `backdrop-filter: url(#kui-liquid-lens)` creates genuine
 * spherical Liquid Glass optical refraction at the orb perimeter.
 */
function buildRadialDisplacementDataUri(): string {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const r = Math.sqrt(nx * nx + ny * ny);
      let dx = 0;
      let dy = 0;
      if (r < 1) {
        // Strong rim optical bending + gentle center magnification
        const rimCurve = Math.pow(r, 2.2) * (1 - r * 0.15);
        dx = -nx * rimCurve;
        dy = -ny * rimCurve;
      }
      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 124)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 124)));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export const LiquidGlassLens: React.FC<LiquidGlassLensProps> = ({ open, lang, onClose }) => {
  const copy = LENS_COPY[lang];
  const orbRef = useRef<HTMLDivElement | null>(null);
  const [followMode, setFollowMode] = useState(false);

  const posRef = useRef({ x: 320, y: 240 });
  const targetRef = useRef({ x: 320, y: 240 });
  const dragRef = useRef({ active: false, offX: 0, offY: 0 });
  const followRef = useRef(followMode);
  followRef.current = followMode;

  const mapUri = useMemo(() => {
    if (typeof document === 'undefined') return '';
    return buildRadialDisplacementDataUri();
  }, []);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const initX = Math.round(window.innerWidth * 0.5 - 74);
    const initY = Math.round(Math.max(88, window.innerHeight * 0.22));
    posRef.current = { x: initX, y: initY };
    targetRef.current = { x: initX, y: initY };

    let rafId = 0;
    const render = () => {
      rafId = window.requestAnimationFrame(render);
      const p = posRef.current;
      const t = targetRef.current;
      const k = dragRef.current.active ? 0.42 : 0.16;
      p.x += (t.x - p.x) * k;
      p.y += (t.y - p.y) * k;
      if (orbRef.current) {
        orbRef.current.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
    };
    rafId = window.requestAnimationFrame(render);

    const onWindowMove = (e: PointerEvent) => {
      if (dragRef.current.active) {
        targetRef.current = {
          x: e.clientX - dragRef.current.offX,
          y: e.clientY - dragRef.current.offY,
        };
      } else if (followRef.current) {
        targetRef.current = {
          x: e.clientX - 74,
          y: e.clientY - 74,
        };
      }
    };

    const onWindowUp = () => {
      dragRef.current.active = false;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('pointermove', onWindowMove, { passive: true });
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Inline SVG Optical Refraction Filter */}
      <svg className="pointer-events-none fixed h-0 w-0" aria-hidden="true">
        <defs>
          <filter
            id="kui-liquid-lens"
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
          >
            {mapUri && (
              <feImage
                href={mapUri}
                x="0"
                y="0"
                width="148"
                height="148"
                preserveAspectRatio="none"
                result="dispMap"
              />
            )}
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              scale="28"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Draggable / Followable 3D Liquid Glass Orb */}
      <div
        ref={orbRef}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          if (followMode) setFollowMode(false);
          dragRef.current = {
            active: true,
            offX: e.clientX - posRef.current.x,
            offY: e.clientY - posRef.current.y,
          };
        }}
        data-cursor="GLASS"
        className={`group fixed left-0 top-0 z-[110] h-[148px] w-[148px] select-none rounded-full will-change-transform ${
          followMode ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Optical Refraction Body */}
        <div
          className="relative h-full w-full overflow-hidden rounded-full"
          style={{
            backdropFilter: 'url(#kui-liquid-lens) saturate(1.38) contrast(1.06)',
            WebkitBackdropFilter: 'blur(1px) saturate(1.38) contrast(1.06)',
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 44%, rgba(160,185,220,0.08) 76%, rgba(255,220,165,0.16) 100%)',
            boxShadow:
              '0 22px 48px -14px rgba(0,0,0,0.34), inset 0 1.5px 2px rgba(255,255,255,0.8), inset 0 -10px 22px rgba(0,0,0,0.14), inset 3px 0 10px rgba(125,211,252,0.22), inset -3px 0 10px rgba(251,191,36,0.22)',
            border: '1px solid rgba(255,255,255,0.45)',
          }}
        >
          {/* Specular Dome Glare */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-3 h-7 w-14 -rotate-[24deg] rounded-full bg-gradient-to-b from-white/75 to-transparent blur-[2px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-5 h-3 w-9 -rotate-[18deg] rounded-full bg-amber-200/45 blur-[3px]"
          />
        </div>

        {/* Tiny Floating Control Pill Below Orb */}
        <div className="pointer-events-auto absolute -bottom-9 left-1/2 flex w-max -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-strong)] bg-[var(--surface-solid)]/95 px-2.5 py-1 shadow-md backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              sfx.tick(700, 0.02);
              setFollowMode((v) => !v);
            }}
            className={`font-mono-ui inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] transition ${
              followMode
                ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'text-[var(--text-2)] hover:text-[var(--text)]'
            }`}
          >
            <LocateFixed className="h-2.5 w-2.5 shrink-0" />
            <span>{followMode ? copy.follow : copy.free}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.tick(580, 0.02);
              onClose();
            }}
            title={copy.close}
            aria-label={copy.close}
            className="cursor-pointer rounded-full p-0.5 text-[var(--text-3)] transition hover:text-[var(--text)]"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
    </>
  );
};
