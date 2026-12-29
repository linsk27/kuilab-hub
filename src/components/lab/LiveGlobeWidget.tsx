import React, { useEffect, useRef, useState } from 'react';
import createGlobe from 'cobe';
import { Globe2, Map as MapIcon } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode, ThemeMode } from '../../types/kui';
import { emitIslandPulse } from '../ui/DynamicIsland';

interface CountryLocale {
  lang: LangCode;
  city: string;
  coordsLabel: string;
  location: [number, number]; // [lat, lng]
}

const COUNTRIES: CountryLocale[] = [
  { lang: 'zh', city: 'Guangdong / Beijing', coordsLabel: '35.8°N · 104.2°E', location: [30.5, 114.3] },
  { lang: 'en', city: 'San Francisco', coordsLabel: '37.8°N · 122.4°W', location: [37.77, -122.42] },
  { lang: 'ja', city: 'Tokyo', coordsLabel: '35.7°N · 139.7°E', location: [35.68, 139.65] },
  { lang: 'fr', city: 'Paris', coordsLabel: '48.9°N · 2.3°E', location: [48.86, 2.35] },
];

function locationToAngles(lat: number, lng: number): [number, number] {
  return [
    Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2),
    (lat * Math.PI) / 180,
  ];
}

interface LiveGlobeWidgetProps {
  theme: ThemeMode;
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
}

/**
 * Interactive 3D Globe Language & Timezone Switcher powered by shuding/cobe v2.
 * Clicking a country smoothly rotates the 3D Earth to its coordinates, displays its live local time,
 * and switches the entire website UI + KUI AI response language.
 */
export const LiveGlobeWidget: React.FC<LiveGlobeWidgetProps> = ({
  theme,
  lang,
  onChangeLang,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [flatMap, setFlatMap] = useState(false);
  const [failed, setFailed] = useState(false);
  const [localClock, setLocalClock] = useState('');

  const activeCountry = COUNTRIES.find((c) => c.lang === lang) || COUNTRIES[0];
  const t = TRANSLATIONS[lang];

  const initAngles = locationToAngles(activeCountry.location[0], activeCountry.location[1]);
  const phiCurRef = useRef(initAngles[0]);
  const thetaCurRef = useRef(initAngles[1] * 0.65);
  const targetAnglesRef = useRef<[number, number] | null>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerDelta = useRef(0);
  const flattenTargetRef = useRef(0);
  const flattenCurRef = useRef(0);

  useEffect(() => {
    flattenTargetRef.current = flatMap ? 1 : 0;
  }, [flatMap]);

  // Smoothly spin globe whenever active language changes
  useEffect(() => {
    const [tPhi, tTheta] = locationToAngles(activeCountry.location[0], activeCountry.location[1]);
    targetAnglesRef.current = [tPhi, Math.max(-0.35, Math.min(0.65, tTheta * 0.68))];
  }, [activeCountry.location]);

  // Live clock in the selected country's timezone
  useEffect(() => {
    const tick = () => {
      try {
        setLocalClock(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: t.timezone,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setLocalClock('');
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [t.timezone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let width = Math.min(canvas.parentElement?.clientWidth || 280, 280);
    const onResize = () => {
      if (canvas.parentElement) {
        width = Math.min(canvas.parentElement.clientWidth, 280);
      }
    };
    window.addEventListener('resize', onResize);

    const isDark = theme === 'dark';
    let globe: ReturnType<typeof createGlobe> | null = null;
    let rafId = 0;

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        width: width * 2,
        height: width * 2,
        phi: phiCurRef.current,
        theta: thetaCurRef.current,
        dark: isDark ? 1 : 0,
        diffuse: 1.15,
        mapSamples: 14000,
        mapBrightness: isDark ? 6.5 : 5.5,
        baseColor: isDark ? [0.22, 0.24, 0.28] : [0.92, 0.93, 0.95],
        markerColor: isDark ? [0.98, 0.98, 0.99] : [0.09, 0.09, 0.11],
        glowColor: isDark ? [0.26, 0.28, 0.33] : [0.88, 0.89, 0.92],
        arcColor: isDark ? [0.85, 0.87, 0.92] : [0.2, 0.21, 0.25],
        arcWidth: 0.42,
        arcHeight: 0.22,
        markers: COUNTRIES.map((c) => ({
          location: c.location,
          size: c.lang === lang ? 0.11 : 0.048,
        })),
        arcs: COUNTRIES.filter((c) => c.lang !== lang).map((c) => ({
          from: activeCountry.location,
          to: c.location,
        })),
        flatten: flattenCurRef.current,
      });
      setFailed(false);

      const tick = () => {
        rafId = window.requestAnimationFrame(tick);
        if (document.hidden || !globe) return;

        if (pointerInteracting.current === null) {
          if (targetAnglesRef.current) {
            const [tPhi, tTheta] = targetAnglesRef.current;
            const diffPhi =
              ((tPhi - phiCurRef.current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            phiCurRef.current += diffPhi * 0.09;
            thetaCurRef.current += (tTheta - thetaCurRef.current) * 0.09;
            if (Math.abs(diffPhi) < 0.015 && Math.abs(tTheta - thetaCurRef.current) < 0.015) {
              targetAnglesRef.current = null;
            }
          } else if (flattenTargetRef.current < 0.5) {
            phiCurRef.current += 0.0024;
          }
        }

        flattenCurRef.current += (flattenTargetRef.current - flattenCurRef.current) * 0.1;

        globe.update({
          phi: phiCurRef.current + pointerDelta.current,
          theta: thetaCurRef.current,
          flatten: flattenCurRef.current,
          width: width * 2,
          height: width * 2,
        });
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setFailed(true);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      try {
        globe?.destroy();
      } catch {
        // ignore
      }
    };
  }, [theme, lang, activeCountry.location]);

  const selectCountry = (c: CountryLocale) => {
    onChangeLang(c.lang);
    emitIslandPulse(TRANSLATIONS[c.lang].islandSwitched, c.lang.toUpperCase());
  };

  return (
    <div className="kui-panel flex h-full flex-col justify-between rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-[var(--text)]" />
          <span className="font-mono-ui text-xs font-semibold tracking-wider text-[var(--text)]">
            {t.globe.header}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setFlatMap((v) => !v)}
          className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] transition ${
            flatMap
              ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
              : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
          }`}
        >
          <MapIcon className="h-3 w-3" />
          {flatMap ? t.globe.sphere : t.globe.unroll}
        </button>
      </div>

      {/* Country Language Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {COUNTRIES.map((c) => {
          const pack = TRANSLATIONS[c.lang];
          const active = c.lang === lang;
          return (
            <button
              key={c.lang}
              type="button"
              onClick={() => selectCountry(c)}
              className={`font-mono-ui cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                active
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {pack.countryLabel}
            </button>
          );
        })}
      </div>

      {/* 3D Interactive Globe */}
      <div className="relative mx-auto my-1 flex w-full max-w-[265px] items-center justify-center">
        {failed ? (
          <div className="font-mono-ui flex h-[230px] w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs text-[var(--text-3)]">
            {activeCountry.city} · {t.nativeName}
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              targetAnglesRef.current = null;
              pointerInteracting.current = e.clientX - pointerDelta.current * 220;
              setDragging(true);
            }}
            onPointerUp={() => {
              pointerInteracting.current = null;
              phiCurRef.current += pointerDelta.current;
              pointerDelta.current = 0;
              setDragging(false);
            }}
            onPointerOut={() => {
              if (pointerInteracting.current !== null) {
                pointerInteracting.current = null;
                phiCurRef.current += pointerDelta.current;
                pointerDelta.current = 0;
                setDragging(false);
              }
            }}
            onPointerMove={(e) => {
              if (pointerInteracting.current !== null) {
                pointerDelta.current = (e.clientX - pointerInteracting.current) / 220;
              }
            }}
            style={{ width: '100%', maxWidth: 260, aspectRatio: '1 / 1' }}
            className={`block touch-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            aria-label="Interactive 3D globe language switcher"
          />
        )}
      </div>

      {/* Active Country & Live Timezone Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
            <span>{t.nativeName}</span>
            <span className="font-mono-ui rounded border border-[var(--border)] px-1.5 py-0.5 text-[9.5px] font-normal text-[var(--text-2)]">
              {t.globe.activeTag}
            </span>
          </div>
          <div className="font-mono-ui mt-0.5 text-[10px] text-[var(--text-3)]">
            {activeCountry.city} · {activeCountry.coordsLabel}
          </div>
        </div>

        <div className="font-mono-ui text-right">
          <div className="text-xs font-semibold tabular-nums text-[var(--text)]">
            {localClock}
          </div>
          <div className="text-[10px] text-[var(--text-3)]">{t.tzLabel}</div>
        </div>
      </div>
    </div>
  );
};
