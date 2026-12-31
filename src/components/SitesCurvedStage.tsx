import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Lock,
  Sparkles,
} from 'lucide-react';
import { LIVE_SITES } from '../data/knowledge';
import type { LangCode, LiveSite } from '../types/kui';
import { sfx } from '../utils/sfx';

interface SitesCurvedStageProps {
  activeId: string;
  lang: LangCode;
  siteMeta: Record<string, { name?: string; subtitle: string }>;
  onSelect: (id: string) => void;
  onEnterLive: (id: string) => void;
}

const STAGE_COPY: Record<LangCode, { openExternal: string }> = {
  zh: { openExternal: '新窗口打开' },
  en: { openExternal: 'Open Site' },
  ja: { openExternal: '元サイトを開く' },
  fr: { openExternal: 'Ouvrir le site' },
};

const ARTWORK_COPY: Record<
  LangCode,
  {
    gblogHeadline: string;
    interviewHeadline: string;
    rubric: [string, string, string];
  }
> = {
  zh: {
    gblogHeadline: 'AI Agent 工程化与 Skill Hub 架构演进',
    interviewHeadline: '别急着背答案，先把这道题讲明白。',
    rubric: ['架构原理', '边界追问', '表达清晰'],
  },
  en: {
    gblogHeadline: 'AI Agent Engineering & Skill Hub Architecture',
    interviewHeadline: 'Don’t memorize—explain how the system works.',
    rubric: ['Architecture', 'Edge Cases', 'Clarity'],
  },
  ja: {
    gblogHeadline: 'AI Agent 設計と Skill Hub アーキテクチャ',
    interviewHeadline: '暗記より先に、仕組みを自分の言葉で説明しよう。',
    rubric: ['設計原理', '境界深掘り', '説明の明確さ'],
  },
  fr: {
    gblogHeadline: 'Ingénierie d’Agents IA & Architecture Skill Hub',
    interviewHeadline: 'Explique d’abord le mécanisme avant de réciter.',
    rubric: ['Architecture', 'Cas limites', 'Clarté'],
  },
};

const SitePanelArtwork: React.FC<{ site: LiveSite; active: boolean; lang: LangCode }> = ({
  site,
  active,
  lang,
}) => {
  const [tick, setTick] = useState(0);
  const art = ARTWORK_COPY[lang];

  useEffect(() => {
    if (site.id !== 'dsmoney' || !active) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [site.id, active]);

  if (site.id === 'gblog') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:30px_30px] opacity-30" />
        <div className="relative flex items-center justify-between">
          <span className="font-mono-ui text-[10px] tracking-[0.14em] text-[var(--text-3)]">
            EDITORIAL · RSS LIVE
          </span>
          <span className="font-mono-ui text-[10px] text-[var(--text-3)]">12 POSTS</span>
        </div>

        <div className="relative my-auto grid grid-cols-12 gap-3 pt-2">
          <div className="col-span-7 flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-solid)]/90 p-3.5">
            <div className="space-y-1.5">
              <div className="font-mono-ui text-[9px] uppercase tracking-widest text-[var(--text-3)]">
                FEATURED
              </div>
              <div className="text-xs font-semibold leading-snug text-[var(--text)] sm:text-sm">
                {art.gblogHeadline}
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="h-1.5 w-full rounded-full bg-[var(--border-strong)]/55" />
                <div className="h-1.5 w-4/5 rounded-full bg-[var(--border)]" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              <span className="font-mono-ui text-[9.5px] text-[var(--text-3)]">gblog.kuilab.cn</span>
            </div>
          </div>

          <div className="col-span-5 flex flex-col gap-2.5">
            <div className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 p-3">
              <div className="font-mono-ui text-[9px] text-[var(--text-3)]">01 · SKILL</div>
              <div className="mt-1.5 h-2 w-5/6 rounded bg-[var(--text)]/18" />
              <div className="mt-1.5 h-1.5 w-2/3 rounded bg-[var(--border-strong)]/55" />
            </div>
            <div className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 p-3">
              <div className="font-mono-ui text-[9px] text-[var(--text-3)]">02 · ARCH</div>
              <div className="mt-1.5 h-2 w-3/4 rounded bg-[var(--text)]/18" />
              <div className="mt-1.5 h-1.5 w-1/2 rounded bg-[var(--border-strong)]/55" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (site.id === 'interview') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-400/12 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <span className="font-mono-ui text-[10px] tracking-[0.14em] text-[var(--text-3)]">
            AI INTERVIEWER · 798 Q
          </span>
          <span className="font-mono-ui text-[10px] text-amber-500 dark:text-amber-300">
            SCORE 92
          </span>
        </div>

        <div className="relative my-auto pt-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-solid)]/90 p-3.5">
            <div className="text-xs font-semibold text-[var(--text)] sm:text-sm">
              {art.interviewHeadline}
            </div>
            <div className="mt-3 space-y-2">
              {[
                { label: art.rubric[0], pct: '92%' },
                { label: art.rubric[1], pct: '84%' },
                { label: art.rubric[2], pct: '96%' },
              ].map((bar) => (
                <div key={bar.label} className="flex items-center gap-2">
                  <span className="font-mono-ui w-12 shrink-0 text-[9.5px] text-[var(--text-3)]">
                    {bar.label}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--text)] via-[var(--text-2)] to-amber-400/80"
                      style={{ width: bar.pct }}
                    />
                  </div>
                  <span className="font-mono-ui w-7 text-right text-[9.5px] text-[var(--text-2)]">
                    {bar.pct}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (site.id === 'dsmoney') {
    const liveVal = (2846.42 + tick * 0.17).toFixed(2);
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -bottom-8 left-1/2 h-36 w-52 -translate-x-1/2 rounded-full bg-[var(--text)]/8 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <span className="font-mono-ui text-[10px] tracking-[0.14em] text-[var(--text-3)]">
            LIVE STREAM LEDGER
          </span>
          <span className="font-mono-ui flex items-center gap-1 text-[10px] text-[var(--text-3)]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            1Hz SYNC
          </span>
        </div>

        <div className="relative my-auto flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)]/90 px-4 py-5 text-center">
          <span className="font-mono-ui text-[9.5px] uppercase tracking-[0.18em] text-[var(--text-3)]">
            REAL-TIME BALANCE
          </span>
          <div className="font-mono-ui mt-1 text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            ¥ {liveVal}
          </div>
          <svg viewBox="0 0 180 28" className="mt-2.5 h-6 w-full max-w-[200px]" aria-hidden="true">
            <path
              d="M2,22 Q24,18 42,19 T84,12 T128,15 T178,5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="text-[var(--text)] opacity-75"
            />
            <circle cx="178" cy="5" r="2.6" className="fill-amber-400" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-5 sm:p-6">
      <div className="relative flex items-center justify-between">
        <span className="font-mono-ui text-[10px] tracking-[0.14em] text-[var(--text-3)]">
          THREE.JS · CSS3D
        </span>
        <span className="font-mono-ui text-[10px] text-[var(--text-3)]">60 FPS WEBGL</span>
      </div>

      <div className="relative my-auto flex flex-1 items-center justify-center">
        <div className="relative flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
          <div className="absolute inset-0 rounded-full border border-[var(--border-strong)]/80" />
          <div className="absolute inset-2.5 rotate-45 rounded-full border border-dashed border-[var(--text-3)]/50" />
          <div
            className="absolute inset-5 rounded-full border border-[var(--text)]/40"
            style={{ transform: 'rotateX(62deg)' }}
          />
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-solid)] shadow-md">
            <Sparkles className="h-4 w-4 text-[var(--text)]" />
          </div>
          <span className="absolute -right-2 top-5 h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.75)]" />
          <span className="absolute bottom-4 left-0 h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
        </div>
      </div>
    </div>
  );
};

export const SitesCurvedStage: React.FC<SitesCurvedStageProps> = ({
  activeId,
  lang,
  siteMeta,
  onSelect,
  onEnterLive,
}) => {
  const copy = STAGE_COPY[lang];
  const initialIdx = Math.max(
    0,
    LIVE_SITES.findIndex((s) => s.id === activeId)
  );
  const [focusIdx, setFocusIdx] = useState(initialIdx);
  const [dragOffset, setDragOffset] = useState(0);
  const [stageWidth, setStageWidth] = useState(1080);
  const [hoverPos, setHoverPos] = useState({ x: 50, y: 50 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    captured: boolean;
    pointerId: number;
    startX: number;
    moved: boolean;
  }>({
    active: false,
    captured: false,
    pointerId: -1,
    startX: 0,
    moved: false,
  });
  const wheelLockRef = useRef(0);

  useEffect(() => {
    const idx = LIVE_SITES.findIndex((s) => s.id === activeId);
    if (idx >= 0 && idx !== focusIdx) setFocusIdx(idx);
  }, [activeId, focusIdx]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const sync = () => setStageWidth(el.getBoundingClientRect().width || 1080);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stepTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(LIVE_SITES.length - 1, nextIdx));
    if (clamped !== focusIdx) {
      sfx.tick(680 + clamped * 35, 0.024);
      setFocusIdx(clamped);
      onSelect(LIVE_SITES[clamped].id);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepTo(focusIdx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepTo(focusIdx + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isCompact = stageWidth < 640;
  const cardW = isCompact ? Math.min(316, stageWidth - 40) : Math.min(520, stageWidth * 0.44);
  const cardH = isCompact ? 228 : 316;
  const angleStep = isCompact ? 34 : 30;
  const radius = isCompact ? 430 : 780;

  const virtualIdx = focusIdx - dragOffset / Math.max(180, cardW * 0.65);
  const activeSite = LIVE_SITES[focusIdx] || LIVE_SITES[0];

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    // Do NOT call setPointerCapture here — calling capture on pointerdown hijacks child onClick!
    dragRef.current = {
      active: true,
      captured: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      setHoverPos({
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100,
      });
    }
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 8) {
      dragRef.current.moved = true;
      if (!dragRef.current.captured && stageRef.current) {
        try {
          stageRef.current.setPointerCapture(dragRef.current.pointerId);
          dragRef.current.captured = true;
        } catch {
          // ignore
        }
      }
      setDragOffset(dx);
    }
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    const dx = dragOffset;
    const wasMoved = dragRef.current.moved;
    if (dragRef.current.captured && stageRef.current) {
      try {
        stageRef.current.releasePointerCapture(dragRef.current.pointerId);
      } catch {
        // ignore
      }
    }
    dragRef.current.active = false;
    dragRef.current.captured = false;
    setDragOffset(0);
    if (wasMoved) {
      if (dx < -50) stepTo(focusIdx + 1);
      else if (dx > 50) stepTo(focusIdx - 1);
    }
  };

  const focusIdxRef = useRef(focusIdx);
  focusIdxRef.current = focusIdx;
  const stepToRef = useRef(stepTo);
  stepToRef.current = stepTo;

  // Non-passive native wheel listener: orbits the 3D arc and prevents outer page scroll bounce
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(dominant) < 16) return;
      const now = performance.now();
      if (now - wheelLockRef.current < 260) return;
      wheelLockRef.current = now;
      if (dominant > 0) stepToRef.current(focusIdxRef.current + 1);
      else stepToRef.current(focusIdxRef.current - 1);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl">
      {/* Subtle Studio Horizon Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(58% 42% at 50% 44%, rgba(217, 160, 74, 0.08) 0%, transparent 72%)',
        }}
      />

      {/* Full-Width 3D Curved Panoramic Stage + Glossy Floor Reflection */}
      <div
        ref={stageRef}
        data-no-smooth-scroll="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative flex flex-1 cursor-grab items-center justify-center overflow-hidden select-none active:cursor-grabbing"
        style={{ perspective: isCompact ? '1000px' : '1500px' }}
      >
        {/* Minimal Left / Right Orbit Arrows */}
        <button
          type="button"
          onClick={() => stepTo(focusIdx - 1)}
          disabled={focusIdx === 0}
          aria-label="Previous site"
          className="absolute left-2 z-30 hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/85 text-[var(--text-2)] backdrop-blur-md transition hover:scale-105 hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-20 sm:left-4 sm:flex"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => stepTo(focusIdx + 1)}
          disabled={focusIdx === LIVE_SITES.length - 1}
          aria-label="Next site"
          className="absolute right-2 z-30 hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/85 text-[var(--text-2)] backdrop-blur-md transition hover:scale-105 hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-20 sm:right-4 sm:flex"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Subtle Studio Reflection Horizon Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-12 h-px bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent opacity-65"
          style={{ top: `calc(50% + ${Math.round(cardH * 0.5 - 16)}px)` }}
        />

        {/* 3D Cylindrical Arc Container */}
        <div
          className="relative"
          style={{
            width: `${cardW}px`,
            height: `${cardH}px`,
            transformStyle: 'preserve-3d',
            transform: 'translateY(-22px)',
          }}
        >
          {LIVE_SITES.map((site, idx) => {
            const delta = idx - virtualIdx;
            const absDelta = Math.abs(delta);
            const isFocused = idx === focusIdx && Math.abs(dragOffset) < 20;

            const angleDeg = delta * angleStep;
            const rad = (angleDeg * Math.PI) / 180;
            const tx = Math.sin(rad) * radius;
            const tz = (Math.cos(rad) - 1) * radius * 0.72 - absDelta * 40;
            const rotY = -angleDeg * 0.88;
            const opacity = Math.max(0.28, 1 - absDelta * 0.34);
            const scale = Math.max(0.84, 1 - absDelta * 0.07);

            const panelBody = (isReflection: boolean) => (
              <div
                className={`relative flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-[var(--surface-solid)] ${
                  isFocused && !isReflection
                    ? 'border-[var(--border-strong)] shadow-[0_28px_64px_-22px_rgba(0,0,0,0.42)]'
                    : 'border-[var(--border)] shadow-md'
                }`}
              >
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
                    <span className="h-2 w-2 rounded-full bg-[var(--border-strong)] opacity-65" />
                    <span className="h-2 w-2 rounded-full bg-[var(--border-strong)] opacity-40" />
                  </div>
                  <span className="font-mono-ui flex items-center gap-1 truncate text-[10px] text-[var(--text-3)]">
                    <Lock className="h-2.5 w-2.5 shrink-0 opacity-70" />
                    {site.host}
                  </span>
                  <span className="font-mono-ui text-[9.5px] font-medium tracking-wider text-[var(--text-3)]">
                    0{idx + 1}
                  </span>
                </div>

                <div className="relative flex-1 overflow-hidden bg-[var(--bg)]/60">
                  <SitePanelArtwork site={site} active={isFocused && !isReflection} lang={lang} />

                  {isFocused && !isReflection && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `radial-gradient(300px circle at ${hoverPos.x}% ${hoverPos.y}%, rgba(255,244,218,0.16), transparent 65%)`,
                      }}
                    />
                  )}
                </div>
              </div>
            );

            return (
              <div
                key={site.id}
                role="button"
                tabIndex={0}
                data-cursor={isFocused ? 'ENTER' : 'ORBIT'}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (idx === focusIdx) onEnterLive(site.id);
                    else stepTo(idx);
                  }
                }}
                onClick={() => {
                  if (dragRef.current.moved) return;
                  if (idx === focusIdx) {
                    sfx.tick(760, 0.028);
                    onEnterLive(site.id);
                  } else {
                    stepTo(idx);
                  }
                }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformStyle: 'preserve-3d',
                  transform: `translate3d(${tx.toFixed(1)}px, 0px, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
                  opacity,
                  zIndex: 20 - Math.round(absDelta * 5),
                  transition: dragRef.current.active
                    ? 'none'
                    : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease',
                  filter: absDelta > 0.65 ? `blur(${Math.min(1.4, absDelta * 0.65).toFixed(1)}px)` : 'none',
                }}
                className="cursor-pointer will-change-transform focus:outline-none"
              >
                <div className="h-full w-full">{panelBody(false)}</div>

                {/* Real-time Glossy Studio Floor Mirror Reflection */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 top-[calc(100%+8px)] h-[54%] overflow-hidden rounded-2xl"
                  style={{
                    transform: 'scaleY(-1)',
                    opacity: isFocused ? 0.34 : 0.18,
                    filter: 'blur(1.4px)',
                    maskImage:
                      'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 48%, transparent 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 48%, transparent 100%)',
                  }}
                >
                  <div className="h-[185%] w-full">{panelBody(true)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Single Clean Floating Dock Strip (clicking centered 3D card enters live preview directly) */}
      <div className="relative z-20 flex shrink-0 items-center justify-center gap-2 pb-1.5 pt-1">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--surface)]/90 p-1 shadow-sm backdrop-blur-md">
          {LIVE_SITES.map((s, idx) => {
            const active = idx === focusIdx;
            const displayName = siteMeta[s.id]?.name || s.name;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => stepTo(idx)}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-[var(--invert-bg)] text-[var(--invert-text)] shadow-xs'
                    : 'text-[var(--text-2)] hover:text-[var(--text)]'
                }`}
              >
                <span className={`font-mono-ui text-[10px] ${active ? 'opacity-70' : 'opacity-45'}`}>
                  0{idx + 1}
                </span>
                <span>{displayName}</span>
              </button>
            );
          })}
        </div>

        <a
          href={activeSite.url}
          target="_blank"
          rel="noreferrer"
          title={copy.openExternal}
          aria-label={copy.openExternal}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text-2)] backdrop-blur-md transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};
