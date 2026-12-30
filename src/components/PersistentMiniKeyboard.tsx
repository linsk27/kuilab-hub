import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Minus } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../types/kui';
import { sfx } from '../utils/sfx';
import { SlidingNumber } from './ui/SlidingNumber';

interface MiniKey {
  codes: string[];
  label: string;
  span?: number; // out of 22 columns
  colCenter: number; // normalized 0..1 horizontal center for ripple & floating echo
  rowIdx: number;
}

const RAW_ROWS: { codes: string[]; label: string; span?: number }[][] = [
  [
    { codes: ['Escape'], label: 'ESC', span: 2 },
    { codes: ['KeyQ'], label: 'Q', span: 2 },
    { codes: ['KeyW'], label: 'W', span: 2 },
    { codes: ['KeyE'], label: 'E', span: 2 },
    { codes: ['KeyR'], label: 'R', span: 2 },
    { codes: ['KeyT'], label: 'T', span: 2 },
    { codes: ['KeyY'], label: 'Y', span: 2 },
    { codes: ['KeyU'], label: 'U', span: 2 },
    { codes: ['KeyI'], label: 'I', span: 2 },
    { codes: ['KeyO'], label: 'O', span: 2 },
    { codes: ['KeyP'], label: 'P', span: 2 },
  ],
  [
    { codes: ['Tab'], label: 'TAB', span: 2 },
    { codes: ['KeyA'], label: 'A', span: 2 },
    { codes: ['KeyS'], label: 'S', span: 2 },
    { codes: ['KeyD'], label: 'D', span: 2 },
    { codes: ['KeyF'], label: 'F', span: 2 },
    { codes: ['KeyG'], label: 'G', span: 2 },
    { codes: ['KeyH'], label: 'H', span: 2 },
    { codes: ['KeyJ'], label: 'J', span: 2 },
    { codes: ['KeyK'], label: 'K', span: 2 },
    { codes: ['KeyL'], label: 'L', span: 2 },
    { codes: ['Enter', 'NumpadEnter'], label: '↵', span: 2 },
  ],
  [
    { codes: ['ShiftLeft', 'ShiftRight'], label: '⇧', span: 3 },
    { codes: ['KeyZ'], label: 'Z', span: 2 },
    { codes: ['KeyX'], label: 'X', span: 2 },
    { codes: ['KeyC'], label: 'C', span: 2 },
    { codes: ['KeyV'], label: 'V', span: 2 },
    { codes: ['KeyB'], label: 'B', span: 2 },
    { codes: ['KeyN'], label: 'N', span: 2 },
    { codes: ['KeyM'], label: 'M', span: 2 },
    { codes: ['Backspace'], label: '⌫', span: 3 },
    { codes: ['ArrowUp'], label: '↑', span: 2 },
  ],
  [
    { codes: ['ControlLeft', 'ControlRight'], label: 'CTRL', span: 3 },
    { codes: ['MetaLeft', 'MetaRight', 'AltLeft', 'AltRight'], label: 'ALT', span: 3 },
    { codes: ['Space'], label: 'SPACE', span: 10 },
    { codes: ['ArrowLeft'], label: '←', span: 2 },
    { codes: ['ArrowDown'], label: '↓', span: 2 },
    { codes: ['ArrowRight'], label: '→', span: 2 },
  ],
];

const ROWS: MiniKey[][] = RAW_ROWS.map((row, rowIdx) => {
  let cursor = 0;
  return row.map((item) => {
    const span = item.span ?? 2;
    const colCenter = (cursor + span * 0.5) / 22;
    cursor += span;
    return { ...item, span, colCenter, rowIdx };
  });
});

const CODE_TO_KEY = new Map<string, MiniKey>();
for (const row of ROWS) {
  for (const key of row) {
    for (const c of key.codes) CODE_TO_KEY.set(c, key);
  }
}

interface FloatingEcho {
  id: number;
  label: string;
  leftPct: number;
  topPct: number;
}

function formatKeyLabel(e: KeyboardEvent): string {
  if (e.code === 'Space') return '␣';
  if (e.key === 'Enter') return '↵';
  if (e.key === 'Backspace') return '⌫';
  if (e.key === 'Escape') return 'ESC';
  if (e.key === 'ArrowUp') return '↑';
  if (e.key === 'ArrowDown') return '↓';
  if (e.key === 'ArrowLeft') return '←';
  if (e.key === 'ArrowRight') return '→';
  if (e.key === 'Control') return 'CTRL';
  if (e.key === 'Shift') return '⇧';
  if (e.key === 'Alt') return 'ALT';
  if (e.key === 'Meta') return '⌘';
  if (e.key === 'Tab') return 'TAB';
  if (e.key === 'Process') return e.code.replace(/^Key|^Digit/, '');
  return e.key.length <= 4 ? e.key.toUpperCase() : e.code.slice(0, 5).toUpperCase();
}

const PersistentMiniKeyboardInner: React.FC<{
  lang?: LangCode;
  inChat?: boolean;
  inSites?: boolean;
}> = ({ lang = 'zh', inChat = false, inSites = false }) => {
  const t = TRANSLATIONS[lang].keyboard;
  const [vw, setVw] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [manualCollapsed, setManualCollapsed] = useState<boolean | null>(null);
  const [pressed, setPressed] = useState<Set<string>>(() => new Set());
  const [rippleOrigin, setRippleOrigin] = useState<{ r: number; c: number; id: number } | null>(null);
  const [echoes, setEchoes] = useState<FloatingEcho[]>([]);
  const [lastKey, setLastKey] = useState<string>('READY');
  const [count, setCount] = useState(0);
  const [pulse, setPulse] = useState(false);
  const [cadence, setCadence] = useState<number[]>([0.18, 0.24, 0.16, 0.22, 0.14, 0.2, 0.15]);
  const [hoverTilt, setHoverTilt] = useState({ rx: 0, ry: 0 });
  const [recoil, setRecoil] = useState({ rx: 0, ry: 0, ty: 0 });

  const echoIdRef = useRef(1);
  const pulseTimer = useRef<number | null>(null);
  const recoilTimer = useRef<number | null>(null);
  const rippleTimer = useRef<number | null>(null);
  const lastHitTs = useRef(0);

  const triggerFeedback = (code: string, label: string, autoRelease = false) => {
    const now = performance.now();
    const gap = Math.max(40, now - lastHitTs.current);
    lastHitTs.current = now;
    const burst = Math.min(1, Math.max(0.32, 260 / gap));

    setLastKey(label);
    setCount((c) => c + 1);
    setPulse(true);
    setCadence((prev) => [...prev.slice(1), burst]);

    if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setPulse(false), 200);

    const meta = CODE_TO_KEY.get(code);
    const colCenter = meta ? meta.colCenter : 0.5;
    const rowIdx = meta ? meta.rowIdx : 1.5;

    sfx.keyThock(colCenter - 0.5);

    // 1. Directional mechanical chassis recoil
    const ry = (colCenter - 0.5) * 7.5;
    const rx = (rowIdx / 3 - 0.5) * -5.5;
    setRecoil({ rx, ry, ty: 2.2 });
    if (recoilTimer.current) window.clearTimeout(recoilTimer.current);
    recoilTimer.current = window.setTimeout(() => setRecoil({ rx: 0, ry: 0, ty: 0 }), 120);

    // 2. Neighbor shockwave ripple across key matrix
    const ripId = echoIdRef.current++;
    setRippleOrigin({ r: rowIdx, c: colCenter * 10, id: ripId });
    if (rippleTimer.current) window.clearTimeout(rippleTimer.current);
    rippleTimer.current = window.setTimeout(() => setRippleOrigin(null), 240);

    // 3. Pop-up kinetic floating key echo above pressed keycap
    const echo: FloatingEcho = {
      id: ripId,
      label,
      leftPct: 6 + colCenter * 88,
      topPct: 24 + (rowIdx / 3) * 58,
    };
    setEchoes((prev) => [...prev.slice(-5), echo]);
    window.setTimeout(() => {
      setEchoes((prev) => prev.filter((item) => item.id !== ripId));
    }, 560);

    setPressed((prev) => {
      if (prev.has(code)) return prev;
      const next = new Set(prev);
      next.add(code);
      return next;
    });

    if (autoRelease) {
      window.setTimeout(() => {
        setPressed((prev) => {
          if (!prev.has(code)) return prev;
          const next = new Set(prev);
          next.delete(code);
          return next;
        });
      }, 150);
    }
  };

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Auto-tuck into compact live pill whenever entering chat or Sites studio on screens where full keyboard could overlap UI
  const wouldOverlap = (inChat && vw < 1460) || (inSites && vw < 1860) || vw < 1160;
  useEffect(() => {
    if (wouldOverlap) {
      setManualCollapsed(null);
    }
  }, [wouldOverlap]);

  const collapsed = manualCollapsed !== null ? manualCollapsed : wouldOverlap;

  // Gentle idle decay for OLED cadence bars
  useEffect(() => {
    const id = window.setInterval(() => {
      setCadence((prev) =>
        prev.map((v) => (v > 0.16 ? Math.max(0.15, v * 0.84) : v))
      );
    }, 260);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      triggerFeedback(e.code, formatKeyLabel(e), false);
    };

    const onUp = (e: KeyboardEvent) => {
      setPressed((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const onBlur = () => setPressed(new Set());

    window.addEventListener('keydown', onDown, { passive: true });
    window.addEventListener('keyup', onUp, { passive: true });
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
      if (recoilTimer.current) window.clearTimeout(recoilTimer.current);
      if (rippleTimer.current) window.clearTimeout(rippleTimer.current);
    };
  }, []);

  if (collapsed) {
    return (
      <div className="fixed bottom-5 left-5 z-30 hidden md:block">
        <button
          type="button"
          onClick={() => setManualCollapsed(false)}
          title={t.expandTitle}
          className={`kui-glass font-mono-ui flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-[11px] transition-all duration-150 ${
            pulse
              ? 'scale-105 border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
              : 'text-[var(--text-2)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:text-[var(--text)]'
          }`}
        >
          <Keyboard className="h-3.5 w-3.5" />
          <span className="font-semibold">{lastKey}</span>
          <span className="opacity-60">{String(count).padStart(3, '0')}</span>
        </button>
      </div>
    );
  }

  const totalRx = 11 + hoverTilt.rx + recoil.rx;
  const totalRy = hoverTilt.ry + recoil.ry;

  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        setHoverTilt({ rx: -ny * 10, ry: nx * 12 });
      }}
      onPointerLeave={() => setHoverTilt({ rx: 0, ry: 0 })}
      className="fixed bottom-5 left-5 z-30 hidden select-none md:block"
    >
      <div
        className="kui-glass relative w-[294px] rounded-2xl border border-[var(--border-strong)] p-2.5 transition-transform duration-150 ease-out"
        style={{
          transform: `perspective(820px) rotateX(${totalRx.toFixed(1)}deg) rotateY(${totalRy.toFixed(1)}deg) translateY(${recoil.ty}px)`,
          transformOrigin: 'bottom left',
        }}
      >
        {/* Floating Kinetic Keycap Echoes */}
        <div className="pointer-events-none absolute inset-0 overflow-visible">
          {echoes.map((echo) => (
            <span
              key={echo.id}
              style={{ left: `${echo.leftPct}%`, top: `${echo.topPct}%` }}
              className="kui-key-float font-mono-ui absolute z-20 rounded-md border border-[var(--invert-bg)] bg-[var(--invert-bg)] px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--invert-text)] shadow-md"
            >
              {echo.label}
            </span>
          ))}
        </div>

        {/* Tiny OLED Telemetry Bar + Live Typing Cadence Visualizer */}
        <div className="font-mono-ui mb-2 flex items-center justify-between gap-2 px-0.5 text-[10px]">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full transition-all duration-150 ${
                pulse
                  ? 'scale-125 bg-[var(--text)] opacity-100'
                  : 'bg-[var(--text-3)] opacity-55'
              }`}
            />
            <span className="min-w-[36px] font-semibold tracking-wider text-[var(--text)]">
              {lastKey}
            </span>
          </div>

          {/* 7-Bar Live Cadence Sparkline */}
          <div className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
            {cadence.map((lvl, idx) => (
              <span
                key={idx}
                className="w-[3px] rounded-full bg-[var(--text)] transition-all duration-150"
                style={{
                  height: `${Math.round(lvl * 14)}px`,
                  opacity: 0.25 + lvl * 0.72,
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 text-[var(--text-3)]">
            <SlidingNumber value={String(count).padStart(4, '0')} />
            <button
              type="button"
              onClick={() => setManualCollapsed(true)}
              title={t.collapseTitle}
              className="cursor-pointer rounded p-0.5 text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              <Minus className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Sculpted 4-Row Mini Key Matrix with Neighbor Shockwave Ripple */}
        <div className="space-y-1.5">
          {ROWS.map((row, rIdx) => (
            <div
              key={rIdx}
              className="grid gap-1"
              style={{ gridTemplateColumns: 'repeat(22, minmax(0, 1fr))' }}
            >
              {row.map((k) => {
                const isDown = k.codes.some((c) => pressed.has(c));
                let isNeighbor = false;
                if (rippleOrigin && !isDown) {
                  const dist = Math.hypot(
                    k.rowIdx - rippleOrigin.r,
                    k.colCenter * 10 - rippleOrigin.c
                  );
                  if (dist > 0.1 && dist < 1.95) isNeighbor = true;
                }

                return (
                  <button
                    key={k.codes[0]}
                    type="button"
                    tabIndex={-1}
                    onPointerDown={() => triggerFeedback(k.codes[0], k.label, true)}
                    style={{
                      gridColumn: `span ${k.span ?? 2} / span ${k.span ?? 2}`,
                      transform: isDown
                        ? 'translateY(3px) scale(0.95)'
                        : isNeighbor
                          ? 'translateY(1px) scale(0.98)'
                          : 'translateY(0px) scale(1)',
                      boxShadow: isDown
                        ? '0 0 0 1px var(--invert-bg)'
                        : isNeighbor
                          ? '0 1.5px 0 0 var(--border-strong)'
                          : '0 2.5px 0 0 var(--border-strong)',
                    }}
                    className={`font-mono-ui flex h-[22px] cursor-pointer items-center justify-center rounded-[5px] border text-[8.5px] font-semibold transition-all duration-100 ease-out ${
                      isDown
                        ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                        : isNeighbor
                          ? 'border-[var(--border-strong)] bg-[var(--surface-hover)] text-[var(--text)]'
                          : 'border-[var(--border)] bg-[var(--surface-solid)] text-[var(--text-2)] hover:-translate-y-[1px] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                    }`}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PersistentMiniKeyboard = React.memo(PersistentMiniKeyboardInner);
