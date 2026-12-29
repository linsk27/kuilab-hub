import React, { useEffect, useRef, useState } from 'react';
import createGlobe from 'cobe';
import { AnimatePresence, motion } from 'framer-motion';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode, ThemeMode } from '../types/kui';
import { sfx } from '../utils/sfx';
import { emitIslandPulse } from './ui/DynamicIsland';

interface CountryOrbitItem {
  lang: LangCode;
  shortLabel: string;
  location: [number, number]; // [lat, lng]
  dx: number;
  dy: number;
  mobileDx: number;
  mobileDy: number;
}

const COUNTRIES: CountryOrbitItem[] = [
  { lang: 'zh', shortLabel: 'CN · 中文', location: [30.5, 114.3], dx: -4, dy: -94, mobileDx: -22, mobileDy: -182 },
  { lang: 'en', shortLabel: 'US · EN', location: [37.77, -122.42], dx: -72, dy: -66, mobileDx: -26, mobileDy: -140 },
  { lang: 'ja', shortLabel: 'JP · 日本語', location: [35.68, 139.65], dx: -108, dy: -22, mobileDx: -30, mobileDy: -98 },
  { lang: 'fr', shortLabel: 'FR · FR', location: [48.86, 2.35], dx: -106, dy: 24, mobileDx: -34, mobileDy: -56 },
];

const LANG_ORDER: LangCode[] = ['zh', 'en', 'ja', 'fr'];

const LANG_GREETING_LABEL: Record<LangCode, string> = {
  zh: '吾之领域 · 你好',
  en: 'Beyond the Veil',
  ja: '異界の旅人よ',
  fr: 'Voyageur',
};

function locationToAngles(lat: number, lng: number): [number, number] {
  return [
    Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2),
    (lat * Math.PI) / 180,
  ];
}

function formatClock(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return '--:--';
  }
}

interface PersistentMiniGlobeProps {
  theme: ThemeMode;
  lang: LangCode;
  hideOnMobile?: boolean;
  onChangeLang: (lang: LangCode) => void;
}

/**
 * Frameless floating 3D monochrome globe.
 * - Desktop (>=768px): 132px bare 3D Earth at bottom-right; hover to fan out 4 orbital country pills, click to cycle.
 * - Mobile (<768px): Compact 60px bare 3D Earth lifted safely above the bottom Dock; tap to toggle language pills cleanly.
 */
const PersistentMiniGlobeInner: React.FC<PersistentMiniGlobeProps> = ({
  theme,
  lang,
  hideOnMobile = false,
  onChangeLang,
}) => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [hovered, setHovered] = useState(false);
  const [hoverLang, setHoverLang] = useState<LangCode | null>(null);
  const [dragging, setDragging] = useState(false);
  const [clocks, setClocks] = useState<Record<LangCode, string>>({
    zh: '',
    en: '',
    ja: '',
    fr: '',
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const leaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Tap outside on mobile to collapse the language pills
  useEffect(() => {
    if (!isMobile || !hovered) return;
    const onDown = (e: Event) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setHovered(false);
        setHoverLang(null);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [isMobile, hovered]);

  const previewLang = hoverLang || lang;
  const activeCountry = COUNTRIES.find((c) => c.lang === previewLang) || COUNTRIES[0];
  const previewPack = TRANSLATIONS[previewLang];

  const initAngles = locationToAngles(activeCountry.location[0], activeCountry.location[1]);
  const phiCurRef = useRef(initAngles[0]);
  const thetaCurRef = useRef(initAngles[1] * 0.65);
  const targetAnglesRef = useRef<[number, number] | null>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const pointerDelta = useRef(0);
  const pointerMovedRef = useRef(false);
  const hoveredRef = useRef(false);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    const [tPhi, tTheta] = locationToAngles(activeCountry.location[0], activeCountry.location[1]);
    targetAnglesRef.current = [tPhi, Math.max(-0.35, Math.min(0.65, tTheta * 0.68))];
  }, [activeCountry.location]);

  useEffect(() => {
    const update = () => {
      setClocks({
        zh: formatClock(TRANSLATIONS.zh.timezone),
        en: formatClock(TRANSLATIONS.en.timezone),
        ja: formatClock(TRANSLATIONS.ja.timezone),
        fr: formatClock(TRANSLATIONS.fr.timezone),
      });
    };
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const hidden = isMobile && hideOnMobile;

  useEffect(() => {
    if (hidden) {
      setHovered(false);
      setHoverLang(null);
    }
  }, [hidden]);

  useEffect(() => {
    if (hidden) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isDark = theme === 'dark';
    const focusCountry = COUNTRIES.find((c) => c.lang === lang) || COUNTRIES[0];
    const renderSize = isMobile ? 160 : 280;
    let globe: ReturnType<typeof createGlobe> | null = null;
    let rafId = 0;
    let lastDraw = 0;

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        width: renderSize,
        height: renderSize,
        phi: phiCurRef.current,
        theta: thetaCurRef.current,
        dark: isDark ? 1 : 0,
        diffuse: 1.2,
        mapSamples: isMobile ? 4500 : 8000,
        mapBrightness: isDark ? 7.2 : 5.4,
        baseColor: isDark ? [0.34, 0.36, 0.42] : [0.93, 0.94, 0.96],
        markerColor: isDark ? [0.99, 0.99, 1] : [0.09, 0.09, 0.11],
        glowColor: isDark ? [0.42, 0.45, 0.52] : [0.9, 0.91, 0.94],
        arcColor: isDark ? [0.88, 0.9, 0.95] : [0.18, 0.2, 0.24],
        arcWidth: 0.45,
        arcHeight: 0.24,
        markers: COUNTRIES.map((c) => ({
          location: c.location,
          size: c.lang === lang ? 0.12 : 0.055,
        })),
        arcs: COUNTRIES.filter((c) => c.lang !== lang).map((c) => ({
          from: focusCountry.location,
          to: c.location,
        })),
      });

      const tick = (now: number) => {
        rafId = window.requestAnimationFrame(tick);
        if (document.hidden || !globe) return;

        const isActive =
          hoveredRef.current ||
          pointerInteracting.current !== null ||
          targetAnglesRef.current !== null;

        if (!isActive && now - lastDraw < (isMobile ? 48 : 34)) return;
        lastDraw = now;

        if (pointerInteracting.current === null) {
          if (targetAnglesRef.current) {
            const [tPhi, tTheta] = targetAnglesRef.current;
            const diffPhi =
              ((tPhi - phiCurRef.current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            phiCurRef.current += diffPhi * 0.11;
            thetaCurRef.current += (tTheta - thetaCurRef.current) * 0.11;
            if (Math.abs(diffPhi) < 0.012 && Math.abs(tTheta - thetaCurRef.current) < 0.012) {
              targetAnglesRef.current = null;
            }
          } else {
            phiCurRef.current += hoveredRef.current ? 0.006 : 0.0026;
          }
        }

        globe.update({
          phi: phiCurRef.current + pointerDelta.current,
          theta: thetaCurRef.current,
          width: renderSize,
          height: renderSize,
        });
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      // gracefully ignore if WebGL unavailable
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      try {
        globe?.destroy();
      } catch {
        // ignore
      }
    };
  }, [theme, lang, isMobile, hidden]);

  const enterZone = () => {
    if (isMobile) return;
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setHovered(true);
  };

  const leaveZone = () => {
    if (isMobile) return;
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      setHoverLang(null);
    }, 180);
  };

  const selectLanguage = (next: LangCode) => {
    sfx.tick(760, 0.032);
    sfx.speakGreeting(next);
    onChangeLang(next);
    emitIslandPulse(
      `${LANG_GREETING_LABEL[next]} · ${TRANSLATIONS[next].nativeName}`,
      next.toUpperCase()
    );
    if (isMobile) {
      setHovered(false);
      setHoverLang(null);
    }
  };

  const cycleLanguage = () => {
    const idx = LANG_ORDER.indexOf(lang);
    const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
    selectLanguage(next);
  };

  if (hidden) return null;

  return (
    <div
      ref={rootRef}
      className={`pointer-events-none z-30 select-none ${
        isMobile
          ? 'absolute bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-4'
          : 'fixed bottom-5 right-5'
      }`}
      aria-label="Floating 3D globe language switcher"
    >
      <div className={isMobile ? 'relative h-[72px] w-[72px]' : 'relative h-[132px] w-[132px]'}>
        {/* Desktop Transparent Hover Bridge */}
        {!isMobile && hovered && (
          <div
            onMouseEnter={enterZone}
            onMouseLeave={leaveZone}
            className="pointer-events-auto absolute -left-[150px] -top-[115px] h-[265px] w-[290px] rounded-full"
          />
        )}

        {/* 4 Country Pills: quarter-arc orbit on desktop, crisp upward stack on mobile */}
        <AnimatePresence>
          {hovered &&
            COUNTRIES.map((c, idx) => {
              const active = c.lang === lang;
              const targetX = isMobile ? c.mobileDx : c.dx;
              const targetY = isMobile ? c.mobileDy : c.dy;
              return (
                <motion.button
                  key={c.lang}
                  type="button"
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0.7 }}
                  animate={{ opacity: 1, x: targetX, y: targetY, scale: 1 }}
                  exit={{ opacity: 0, x: 0, y: 0, scale: 0.7 }}
                  transition={{
                    type: 'spring',
                    stiffness: 430,
                    damping: 28,
                    delay: idx * 0.025,
                  }}
                  onMouseEnter={() => {
                    if (!isMobile) {
                      enterZone();
                      setHoverLang(c.lang);
                    }
                  }}
                  onMouseLeave={() => {
                    if (!isMobile) {
                      setHoverLang(null);
                      leaveZone();
                    }
                  }}
                  onClick={() => selectLanguage(c.lang)}
                  style={{ left: '50%', top: '50%', translate: '-50% -50%' }}
                  className={`font-mono-ui pointer-events-auto absolute z-20 cursor-pointer whitespace-nowrap rounded-full border font-medium shadow-md backdrop-blur-md transition-colors ${
                    isMobile ? 'px-3 py-1.5 text-[11px]' : 'px-2.5 py-1 text-[10.5px]'
                  } ${
                    active
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface-solid)]/95 text-[var(--text)] hover:border-[var(--text)] hover:bg-[var(--invert-bg)] hover:text-[var(--invert-text)]'
                  }`}
                >
                  {c.shortLabel}
                </motion.button>
              );
            })}
        </AnimatePresence>

        {/* Subtle Orbital Halo Ring */}
        <motion.div
          aria-hidden="true"
          animate={{
            opacity: hovered ? 0.5 : 0,
            scale: hovered ? 1.12 : 0.92,
          }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none absolute inset-0 rounded-full border border-dashed border-[var(--border-strong)]"
        />

        {/* Frameless Bare 3D Earth Sphere */}
        <motion.div
          onMouseEnter={enterZone}
          onMouseLeave={leaveZone}
          animate={{
            scale: hovered ? 1.07 : 1,
            y: hovered ? -3 : 0,
          }}
          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          className="pointer-events-auto relative h-full w-full rounded-full"
        >
          {/* Expanded invisible touch hit area on mobile so thumb taps always register cleanly */}
          {isMobile && (
            <button
              type="button"
              onClick={() => setHovered((v) => !v)}
              aria-label="Toggle language switcher"
              className="absolute -inset-2 z-10 cursor-pointer rounded-full bg-transparent"
            />
          )}
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (isMobile) return;
              targetAnglesRef.current = null;
              pointerMovedRef.current = false;
              pointerStartRef.current = { x: e.clientX, y: e.clientY };
              pointerInteracting.current = e.clientX - pointerDelta.current * 140;
              setDragging(true);
            }}
            onPointerMove={(e) => {
              if (isMobile) return;
              if (pointerInteracting.current !== null) {
                const start = pointerStartRef.current;
                if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
                  pointerMovedRef.current = true;
                }
                pointerDelta.current = (e.clientX - pointerInteracting.current) / 140;
              }
            }}
            onPointerUp={() => {
              if (isMobile) return;
              const wasDrag = pointerMovedRef.current;
              pointerInteracting.current = null;
              pointerStartRef.current = null;
              phiCurRef.current += pointerDelta.current;
              pointerDelta.current = 0;
              setDragging(false);
              if (!wasDrag) {
                cycleLanguage();
              }
            }}
            onPointerCancel={() => {
              pointerInteracting.current = null;
              pointerStartRef.current = null;
              pointerDelta.current = 0;
              setDragging(false);
            }}
            style={{ width: '100%', height: '100%' }}
            className={`block bg-transparent touch-none ${
              dragging ? 'cursor-grabbing' : 'cursor-pointer'
            } ${
              theme === 'dark'
                ? 'drop-shadow-[0_8px_18px_rgba(0,0,0,0.5)]'
                : 'drop-shadow-[0_8px_18px_rgba(0,0,0,0.14)]'
            }`}
          />
        </motion.div>

        {/* Whisper-Minimal Bare Monospace Caption Below Sphere */}
        <div
          className={`font-mono-ui pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap tracking-wider transition-colors ${
            isMobile ? '-bottom-3.5 text-[9px]' : '-bottom-3.5 text-[10px]'
          }`}
        >
          {hovered ? (
            <span className="font-medium text-[var(--text)]">
              {previewPack.countryCode} · {clocks[previewLang]} {previewPack.tzLabel.split(' ')[0]}
            </span>
          ) : (
            <span className="text-[var(--text-3)]">
              {isMobile ? previewPack.countryCode : `${previewPack.countryCode} · ${clocks[lang]}`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const PersistentMiniGlobe = React.memo(PersistentMiniGlobeInner);
