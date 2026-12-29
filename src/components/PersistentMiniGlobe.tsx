import React, { useEffect, useRef, useState } from 'react';
import createGlobe from 'cobe';
import { AnimatePresence, motion } from 'framer-motion';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode, ThemeMode } from '../types/kui';
import { emitIslandPulse } from './ui/DynamicIsland';

interface CountryOrbitItem {
  lang: LangCode;
  shortLabel: string;
  location: [number, number]; // [lat, lng]
  // Orbital offset relative to the globe center (upper-left quarter arc)
  dx: number;
  dy: number;
}

const COUNTRIES: CountryOrbitItem[] = [
  { lang: 'zh', shortLabel: 'CN · 中文', location: [30.5, 114.3], dx: -4, dy: -94 },
  { lang: 'en', shortLabel: 'US · EN', location: [37.77, -122.42], dx: -72, dy: -66 },
  { lang: 'ja', shortLabel: 'JP · 日本語', location: [35.68, 139.65], dx: -108, dy: -22 },
  { lang: 'fr', shortLabel: 'FR · FR', location: [48.86, 2.35], dx: -106, dy: 24 },
];

const LANG_ORDER: LangCode[] = ['zh', 'en', 'ja', 'fr'];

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
  onChangeLang: (lang: LangCode) => void;
}

/**
 * Frameless floating 3D monochrome globe anchored at bottom-right.
 * No card box, no click-to-enlarge modal: simply hover the Earth to fan out
 * 4 orbiting country pills around its upper-left arc, hover a pill to spin & preview,
 * click a pill (or click the globe directly to cycle) to switch site + AI language.
 */
const PersistentMiniGlobeInner: React.FC<PersistentMiniGlobeProps> = ({
  theme,
  lang,
  onChangeLang,
}) => {
  const [hovered, setHovered] = useState(false);
  const [hoverLang, setHoverLang] = useState<LangCode | null>(null);
  const [dragging, setDragging] = useState(false);
  const [clocks, setClocks] = useState<Record<LangCode, string>>({
    zh: '',
    en: '',
    ja: '',
    fr: '',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const leaveTimerRef = useRef<number | null>(null);

  const previewLang = hoverLang || lang;
  const activeCountry = COUNTRIES.find((c) => c.lang === previewLang) || COUNTRIES[0];
  const previewPack = TRANSLATIONS[previewLang];

  const initAngles = locationToAngles(activeCountry.location[0], activeCountry.location[1]);
  const phiCurRef = useRef(initAngles[0]);
  const thetaCurRef = useRef(initAngles[1] * 0.65);
  const targetAnglesRef = useRef<[number, number] | null>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerDelta = useRef(0);
  const pointerMovedRef = useRef(false);
  const hoveredRef = useRef(false);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  // Smoothly spin globe toward active or hover-previewed country
  useEffect(() => {
    const [tPhi, tTheta] = locationToAngles(activeCountry.location[0], activeCountry.location[1]);
    targetAnglesRef.current = [tPhi, Math.max(-0.35, Math.min(0.65, tTheta * 0.68))];
  }, [activeCountry.location]);

  // Live timezone clocks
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

  // Frameless transparent cobe v2 WebGL sphere
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isDark = theme === 'dark';
    const focusCountry = COUNTRIES.find((c) => c.lang === lang) || COUNTRIES[0];
    let globe: ReturnType<typeof createGlobe> | null = null;
    let rafId = 0;
    let lastDraw = 0;

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        width: 280,
        height: 280,
        phi: phiCurRef.current,
        theta: thetaCurRef.current,
        dark: isDark ? 1 : 0,
        diffuse: 1.2,
        mapSamples: 8000,
        mapBrightness: isDark ? 6.8 : 5.4,
        baseColor: isDark ? [0.24, 0.26, 0.31] : [0.93, 0.94, 0.96],
        markerColor: isDark ? [0.98, 0.98, 0.99] : [0.09, 0.09, 0.11],
        glowColor: isDark ? [0.28, 0.3, 0.36] : [0.9, 0.91, 0.94],
        arcColor: isDark ? [0.88, 0.9, 0.95] : [0.18, 0.2, 0.24],
        arcWidth: 0.45,
        arcHeight: 0.24,
        markers: COUNTRIES.map((c) => ({
          location: c.location,
          size: c.lang === lang ? 0.115 : 0.052,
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

        if (!isActive && now - lastDraw < 34) return;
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
          width: 280,
          height: 280,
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
  }, [theme, lang]);

  const enterZone = () => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setHovered(true);
  };

  const leaveZone = () => {
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      setHoverLang(null);
    }, 180);
  };

  const selectLanguage = (next: LangCode) => {
    onChangeLang(next);
    emitIslandPulse(TRANSLATIONS[next].islandSwitched, next.toUpperCase());
  };

  const cycleLanguage = () => {
    const idx = LANG_ORDER.indexOf(lang);
    const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
    selectLanguage(next);
  };

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-30 select-none"
      aria-label="Floating 3D globe language switcher"
    >
      {/* Relative anchor centered on the 132px bare 3D Earth */}
      <div className="relative h-[132px] w-[132px]">
        {/* Transparent Hover Bridge (active only while hovered so page clicks underneath stay unobstructed) */}
        {hovered && (
          <div
            onMouseEnter={enterZone}
            onMouseLeave={leaveZone}
            className="pointer-events-auto absolute -left-[150px] -top-[115px] h-[265px] w-[290px] rounded-full"
          />
        )}

        {/* 4 Orbital Country Pills fanning cleanly along the upper-left arc on hover */}
        <AnimatePresence>
          {hovered &&
            COUNTRIES.map((c, idx) => {
              const active = c.lang === lang;
              return (
                <motion.button
                  key={c.lang}
                  type="button"
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0.65 }}
                  animate={{ opacity: 1, x: c.dx, y: c.dy, scale: 1 }}
                  exit={{ opacity: 0, x: 0, y: 0, scale: 0.65 }}
                  transition={{
                    type: 'spring',
                    stiffness: 430,
                    damping: 28,
                    delay: idx * 0.025,
                  }}
                  onMouseEnter={() => {
                    enterZone();
                    setHoverLang(c.lang);
                  }}
                  onMouseLeave={() => {
                    setHoverLang(null);
                    leaveZone();
                  }}
                  onClick={() => selectLanguage(c.lang)}
                  style={{ left: '50%', top: '50%', translate: '-50% -50%' }}
                  className={`font-mono-ui pointer-events-auto absolute z-20 cursor-pointer whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-medium shadow-md backdrop-blur-md transition-colors ${
                    active
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface-solid)]/90 text-[var(--text)] hover:border-[var(--text)] hover:bg-[var(--invert-bg)] hover:text-[var(--invert-text)]'
                  }`}
                >
                  {c.shortLabel}
                </motion.button>
              );
            })}
        </AnimatePresence>

        {/* Subtle Orbital Halo Ring on Hover (pure hairline, zero background fill) */}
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
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              targetAnglesRef.current = null;
              pointerMovedRef.current = false;
              pointerInteracting.current = e.clientX - pointerDelta.current * 140;
              setDragging(true);
            }}
            onPointerMove={(e) => {
              if (pointerInteracting.current !== null) {
                const nextDelta = (e.clientX - pointerInteracting.current) / 140;
                if (Math.abs(nextDelta - pointerDelta.current) > 0.035) {
                  pointerMovedRef.current = true;
                }
                pointerDelta.current = nextDelta;
              }
            }}
            onPointerUp={() => {
              const wasDrag = pointerMovedRef.current;
              pointerInteracting.current = null;
              phiCurRef.current += pointerDelta.current;
              pointerDelta.current = 0;
              setDragging(false);
              if (!wasDrag) {
                cycleLanguage();
              }
            }}
            onPointerCancel={() => {
              pointerInteracting.current = null;
              pointerDelta.current = 0;
              setDragging(false);
            }}
            style={{ width: '100%', height: '100%' }}
            className={`block bg-transparent touch-none ${
              dragging ? 'cursor-grabbing' : 'cursor-pointer'
            } ${
              theme === 'dark'
                ? 'drop-shadow-[0_10px_24px_rgba(0,0,0,0.5)]'
                : 'drop-shadow-[0_10px_24px_rgba(0,0,0,0.14)]'
            }`}
          />
        </motion.div>

        {/* Whisper-Minimal Bare Monospace Caption Below Sphere (no card box) */}
        <div className="font-mono-ui pointer-events-none absolute -bottom-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] tracking-wider transition-colors">
          {hovered ? (
            <span className="font-medium text-[var(--text)]">
              {previewPack.countryCode} · {clocks[previewLang]} {previewPack.tzLabel.split(' ')[0]}
            </span>
          ) : (
            <span className="text-[var(--text-3)]">
              {previewPack.countryCode} · {clocks[lang]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const PersistentMiniGlobe = React.memo(PersistentMiniGlobeInner);
