import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gamepad2, LayoutGrid, Moon, Sun, Terminal } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { CoreState, LangCode, PageRoute, ThemeMode } from '../../types/kui';
import type { AmbientMode } from '../AmbientBackground';
import { SlidingNumber } from './SlidingNumber';

export interface IslandPulse {
  text: string;
  tag?: string;
}

const ISLAND_EVENT = 'kui:island-pulse';

export function emitIslandPulse(text: string, tag = 'SYS') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<IslandPulse>(ISLAND_EVENT, { detail: { text, tag } }));
}

interface DynamicIslandProps {
  coreState: CoreState;
  theme: ThemeMode;
  lang: LangCode;
  ambientMode: AmbientMode;
  onCycleAmbient: () => void;
  onToggleTheme: () => void;
  onOpenShell: () => void;
  onNavigate: (route: PageRoute) => void;
}

const EQ_DELAYS = ['0ms', '140ms', '280ms', '90ms'];
const EQ_HEIGHTS = [6, 10, 8, 5];

function estimatePulseWidth(text: string, tag?: string): number {
  // Estimate CJK vs ASCII width deterministically so width animates numerically without layout FLIP jitter
  let units = 0;
  for (const ch of text) {
    units += ch.charCodeAt(0) > 255 ? 12 : 7;
  }
  const tagW = tag ? tag.length * 7 + 20 : 0;
  return Math.max(190, Math.min(288, units + tagW + 76));
}

/**
 * Single-body Obsidian Glass Dynamic Island.
 * Uses deterministic numeric width/borderRadius springs + overflow height expansion
 * (zero Framer Motion `layout` FLIP conflicts, zero click twitching).
 */
export const DynamicIsland: React.FC<DynamicIslandProps> = ({
  coreState,
  theme,
  lang,
  ambientMode,
  onCycleAmbient,
  onToggleTheme,
  onOpenShell,
  onNavigate,
}) => {
  const t = TRANSLATIONS[lang];
  const [clock, setClock] = useState('');
  const [pulse, setPulse] = useState<IslandPulse | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [vw, setVw] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const tick = () => {
      try {
        setClock(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: t.timezone,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setClock('--:--:--');
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [t.timezone]);

  useEffect(() => {
    let timer: number | null = null;
    const onPulse = (e: Event) => {
      const detail = (e as CustomEvent<IslandPulse>).detail;
      if (!detail?.text) return;
      setPulse(detail);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setPulse(null), 2400);
    };
    window.addEventListener(ISLAND_EVENT, onPulse);
    return () => {
      window.removeEventListener(ISLAND_EVENT, onPulse);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onDocClick = () => setExpanded(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('click', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const isAiBusy =
    coreState === 'thinking' ||
    coreState === 'streaming' ||
    coreState === 'listening' ||
    coreState === 'speaking';
  const isLive = Boolean(pulse) || isAiBusy;

  const liveText = pulse
    ? pulse.text
    : coreState === 'listening'
      ? t.island.aiListening
      : coreState === 'speaking'
        ? t.island.aiSpeaking
        : coreState === 'thinking'
          ? t.island.aiThinking
          : t.island.aiStreaming;

  const isCompact = vw < 640;
  // On mobile, cap live pulse width strictly within the free center band between "KUI LAB" and right buttons
  const mobileSafePulseMax = Math.max(144, Math.min(206, vw - 168));

  // Deterministic numeric width & radius prevent FLIP recalculation tremors
  const targetWidth = expanded
    ? isCompact
      ? Math.min(268, Math.max(228, vw - 28))
      : Math.min(288, Math.max(248, vw - 24))
    : isLive
      ? isCompact
        ? Math.min(estimatePulseWidth(liveText, pulse?.tag), mobileSafePulseMax)
        : Math.min(estimatePulseWidth(liveText, pulse?.tag), 288)
      : hovered && !isCompact
        ? 162
        : isCompact
          ? 110
          : 150;

  const targetRadius = expanded ? 20 : 16;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--ix', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--iy', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="pointer-events-auto relative" onClick={(e) => e.stopPropagation()}>
      <motion.div
        onPointerMove={handlePointerMove}
        onMouseEnter={() => {
          if (!isCompact) setHovered(true);
        }}
        onMouseLeave={() => setHovered(false)}
        animate={{
          width: targetWidth,
          borderRadius: targetRadius,
        }}
        transition={{
          type: 'spring',
          stiffness: 420,
          damping: 35,
          mass: 0.75,
        }}
        className={`kui-island overflow-hidden select-none ${
          isLive && !expanded ? 'kui-island-sweep' : ''
        }`}
      >
        {/* Fixed-Height Top Pill Bar (never shifts vertically during expand/collapse) */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="font-mono-ui relative z-10 flex h-8 w-full cursor-pointer items-center justify-between gap-1.5 px-2.5 text-[10.5px] text-[var(--island-text)] sm:gap-2 sm:px-3.5 sm:text-[11px]"
        >
            {/* Left Indicator + Status/Clock */}
            <div className="flex min-w-0 items-center gap-2">
              <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                {(isLive || expanded) && (
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-45"
                    style={{ background: 'var(--island-dot)' }}
                  />
                )}
                <span
                  className="relative inline-flex h-1.5 w-1.5 rounded-full"
                  style={{ background: isLive ? 'var(--island-dot)' : 'var(--island-dot-idle)' }}
                />
              </span>

              <div className="min-w-0 truncate">
                {expanded ? (
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-[10.5px] font-semibold tracking-[0.14em] text-[var(--island-text)]">
                    <span>KUI ISLAND</span>
                    <span className="opacity-35">·</span>
                    <span className="font-normal text-[var(--island-text-muted)]">
                      {t.countryCode}
                    </span>
                  </span>
                ) : pulse ? (
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                  {pulse.tag && !isCompact && (
                    <span
                      className="rounded px-1.5 py-[1px] text-[9px] font-semibold tracking-wider text-[var(--island-text)]"
                      style={{ background: 'var(--island-tag-bg)' }}
                    >
                      {pulse.tag}
                    </span>
                  )}
                    <span className="truncate font-medium text-[var(--island-text)]">
                      {pulse.text}
                    </span>
                  </span>
                ) : isAiBusy ? (
                  <span className="truncate whitespace-nowrap font-medium text-[var(--island-text)]">
                    {liveText}
                  </span>
                ) : (
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className="text-[10px] font-medium tracking-wider text-[var(--island-text-muted)]">
                      {lang.toUpperCase()}
                    </span>
                    <span className="font-medium tracking-tight text-[var(--island-text)]">
                      <SlidingNumber value={isCompact ? clock.slice(0, 5) : clock} />
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Right Equalizer Micro-Visualizer */}
            <div className="flex shrink-0 items-center gap-2">
              {expanded && (
                <span className="text-[10.5px] tabular-nums text-[var(--island-text-muted)]">
                  <SlidingNumber value={clock} />
                </span>
              )}
              <div className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                {EQ_HEIGHTS.map((h, i) => (
                  <span
                    key={i}
                    style={{
                      height: isLive || expanded ? h : hovered ? Math.max(4, h - 1) : 4,
                      background: isLive ? 'var(--island-eq-live)' : 'var(--island-eq)',
                      animationDelay: EQ_DELAYS[i],
                      animationPlayState: isLive || hovered || expanded ? 'running' : 'paused',
                    }}
                    className="kui-eq-bar w-[2px] rounded-full transition-[height] duration-200"
                  />
                ))}
              </div>
            </div>
          </button>

          {/* Smooth Height-Interpolated Expanded Body (zero layout FLIP jitter) */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                key="island-body"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 overflow-hidden"
              >
                <div className="px-3 pb-3 pt-1">
                  <div
                    className="mb-2.5 h-px w-full"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent, var(--island-divider), transparent)',
                    }}
                  />

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onCycleAmbient();
                        setExpanded(false);
                      }}
                      className="kui-island-tile flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs transition"
                    >
                      <LayoutGrid className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      <span className="truncate">
                        {t.island.bg} {ambientMode.toUpperCase()}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleTheme();
                        setExpanded(false);
                      }}
                      className="kui-island-tile flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs transition"
                    >
                      {theme === 'dark' ? (
                        <Sun className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      ) : (
                        <Moon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      )}
                      <span className="truncate">
                        {theme === 'dark' ? t.island.toLight : t.island.toDark}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenShell();
                        setExpanded(false);
                      }}
                      className="kui-island-tile flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs transition"
                    >
                      <Terminal className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{t.island.shell}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('lab');
                        setExpanded(false);
                      }}
                      className="kui-island-tile flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs transition"
                    >
                      <Gamepad2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{t.island.play}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
      </motion.div>
    </div>
  );
};
