import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ArticleItem, LangCode } from '../../types/kui';
import { markImageLoaded, resolveArticleCoverUrl } from '../../utils/imageUrl';
import { sfx } from '../../utils/sfx';

interface WorkDomeGallery3DProps {
  articles: ArticleItem[];
  lang: LangCode;
  onSelectArticle: (article: ArticleItem) => void;
}

const HINTS: Record<LangCode, string> = {
  zh: '按住 360° 拖拽 · 滚轮或方向键 ← → 漫游 · 点击卡片直读全文',
  en: 'Drag 360° · Scroll or ← → keys to roam · Click any card to read',
  ja: '360° ドラッグ・ホイール / ← → キーで回遊・カードクリックで記事を読む',
  fr: 'Glisser à 360° · Molette ou ← → pour naviguer · Cliquer pour lire',
};

/**
 * Frameless Full-Viewport 3D Spherical Dome Gallery for Work Articles.
 * - Zero box, zero border, zero background plate: expands edge-to-edge across the entire `main` stage
 *   so 3D article cards float freely right over KuiLab's live grid/fluid backdrop.
 */
export const WorkDomeGallery3D: React.FC<WorkDomeGallery3DProps> = ({
  articles,
  lang,
  onSelectArticle,
}) => {
  const rotRef = useRef({ yaw: 0, pitch: -4, velYaw: 0.06, velPitch: 0, dragging: false });
  const dragOriginRef = useRef({ x: 0, y: 0, moved: false });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [angles, setAngles] = useState({ yaw: 0, pitch: -4 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [vw, setVw] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keyboard ← / → roaming + smooth trackpad / wheel horizontal & gentle scroll spin
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        rotRef.current.velYaw += 1.45;
      } else if (e.key === 'ArrowRight') {
        rotRef.current.velYaw -= 1.45;
      }
    };

    const el = stageRef.current;
    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX > 2 || absY > 2) {
        e.preventDefault();
        const delta = absX >= absY ? e.deltaX : e.deltaY * 0.72;
        rotRef.current.velYaw -= Math.max(-4.5, Math.min(4.5, delta * 0.022));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    el?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      el?.removeEventListener('wheel', onWheel);
    };
  }, []);

  const tiles = useMemo(() => {
    const src = articles.length > 0 ? articles : [];
    const total = Math.max(8, Math.min(16, src.length));
    return Array.from({ length: total }, (_, idx) => {
      const article = src[idx % src.length];
      const ring = idx % 2 === 0 ? 0 : 1;
      const ringCount = Math.ceil(total / 2);
      const col = Math.floor(idx / 2);
      const theta = ((col + (ring === 1 ? 0.5 : 0)) / ringCount) * 360;
      const phi = ring === 0 ? 15 : -15;
      return { key: `${article.id}-${idx}`, article, theta, phi };
    });
  }, [articles]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      raf = window.requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (document.hidden) return;

      const r = rotRef.current;
      if (!r.dragging) {
        r.yaw += r.velYaw * dt * 60;
        r.pitch = Math.max(-26, Math.min(26, r.pitch + r.velPitch * dt * 60));
        r.velYaw *= Math.pow(0.94, dt * 60);
        r.velPitch *= Math.pow(0.92, dt * 60);
        if (Math.abs(r.velYaw) < 0.04) {
          r.velYaw += (0.04 - r.velYaw) * 0.03;
        }
        r.pitch += (-4 - r.pitch) * 0.015;
      }
      setAngles({ yaw: r.yaw, pitch: r.pitch });
    };

    raf = window.requestAnimationFrame(tick);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    rotRef.current.dragging = true;
    rotRef.current.velYaw = 0;
    rotRef.current.velPitch = 0;
    dragOriginRef.current = { x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!rotRef.current.dragging) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    if (Math.hypot(dx, dy) > 5) dragOriginRef.current.moved = true;
    dragOriginRef.current.x = e.clientX;
    dragOriginRef.current.y = e.clientY;
    rotRef.current.velYaw = dx * 0.22;
    rotRef.current.velPitch = -dy * 0.13;
    rotRef.current.yaw += dx * 0.22;
    rotRef.current.pitch = Math.max(-26, Math.min(26, rotRef.current.pitch - dy * 0.13));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!rotRef.current.dragging) return;
    rotRef.current.dragging = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // Wide immersive spherical canopy scaled to full screen width
  const radius = vw < 640 ? 290 : vw < 1024 ? 440 : 560;

  return (
    <div className="relative left-1/2 -translate-x-1/2 w-screen overflow-x-clip">
      <div
        ref={stageRef}
        data-cursor="3D · DOME"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ perspective: '1320px' }}
        className="relative flex h-[calc(100dvh-205px)] min-h-[500px] w-full cursor-grab items-center justify-center select-none active:cursor-grabbing sm:min-h-[580px]"
      >
        <div
          style={{
            transformStyle: 'preserve-3d',
            transform: `translateZ(-130px) rotateX(${angles.pitch.toFixed(2)}deg) rotateY(${angles.yaw.toFixed(2)}deg)`,
          }}
          className="relative h-0 w-0"
        >
          {tiles.map((tile) => {
            const worldYawRad = ((tile.theta + angles.yaw) * Math.PI) / 180;
            const facing = Math.cos(worldYawRad);
            const opacity = Math.max(0.12, Math.min(1, 0.3 + facing * 0.72));
            const isHovered = hoveredId === tile.key;
            // Subtle optical depth-of-field blur on far/side receding cards; front card stays razor-sharp
            const dofBlur = isHovered ? 0 : Math.max(0, (0.52 - facing) * 2.4);

            return (
              <button
                key={tile.key}
                type="button"
                onMouseEnter={() => setHoveredId(tile.key)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (dragOriginRef.current.moved) return;
                  sfx.tick(760, 0.024);
                  onSelectArticle(tile.article);
                }}
                style={{
                  transform: `rotateY(${tile.theta}deg) rotateX(${tile.phi}deg) translateZ(${radius}px) ${
                    isHovered ? 'scale(1.08)' : 'scale(1)'
                  }`,
                  opacity,
                  filter: dofBlur > 0.15 ? `blur(${dofBlur.toFixed(2)}px)` : undefined,
                  backfaceVisibility: 'hidden',
                }}
                className="group absolute -left-[116px] -top-[76px] flex h-[152px] w-[232px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)]/92 p-3.5 text-left shadow-[0_24px_54px_-18px_rgba(0,0,0,0.28)] backdrop-blur-md transition-[box-shadow,border-color] duration-200 hover:border-[var(--text)] sm:-left-[138px] sm:-top-[88px] sm:h-[176px] sm:w-[276px]"
              >
                {tile.article.cover && (
                  <img
                    src={resolveArticleCoverUrl(tile.article.cover)}
                    alt={tile.article.title}
                    draggable={false}
                    decoding="async"
                    onLoad={(e) => markImageLoaded(e.currentTarget.src)}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-28 transition-opacity duration-200 group-hover:opacity-44"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/60 to-transparent"
                />

                <div className="font-mono-ui relative flex items-center justify-between text-[9.5px] text-[var(--text-3)]">
                  <span className="rounded-md border border-[var(--border)] bg-[var(--surface-solid)]/88 px-1.5 py-0.5 text-[var(--text-2)]">
                    {tile.article.category}
                  </span>
                  <span>{tile.article.date}</span>
                </div>

                <div className="relative space-y-1">
                  <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--text)] sm:text-[13.5px]">
                    {tile.article.title}
                  </h3>
                  <div className="font-mono-ui inline-flex items-center gap-1 text-[9.5px] text-[var(--text-3)] group-hover:text-[var(--text)]">
                    <span>READ</span>
                    <ArrowUpRight className="h-2.5 w-2.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal whisper hint floating gently near bottom */}
      <div className="pointer-events-none mt-1 flex justify-center px-4">
        <span className="font-mono-ui text-[10px] tracking-wide text-[var(--text-3)]">
          {HINTS[lang]}
        </span>
      </div>
    </div>
  );
};
