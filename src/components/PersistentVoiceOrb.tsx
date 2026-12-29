import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TRANSLATIONS } from '../i18n/translations';
import type { CoreState, LangCode, ThemeMode } from '../types/kui';

interface PersistentVoiceOrbProps {
  theme: ThemeMode;
  lang: LangCode;
  coreState: CoreState;
  micLevelRef: React.MutableRefObject<number>;
  inChat: boolean;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
}

const ORB_CAPTION: Record<
  LangCode,
  { idle: string; listening: string; thinking: string; speaking: string }
> = {
  zh: {
    idle: '小葵 · 能量球',
    listening: '聆听中…',
    thinking: '思考中…',
    speaking: '语音回复中',
  },
  en: {
    idle: 'KUI · ORB',
    listening: 'LISTENING',
    thinking: 'THINKING',
    speaking: 'SPEAKING',
  },
  ja: {
    idle: 'くい · ORB',
    listening: '聞き取り中',
    thinking: '考え中',
    speaking: '発話中',
  },
  fr: {
    idle: 'KUI · ORB',
    listening: 'ÉCOUTE',
    thinking: 'RÉFLEXION',
    speaking: 'PARLE',
  },
};

/**
 * Pure Continuously Flowing Monochrome Liquid-Energy Orb (小葵 · Kui-chan).
 * Zero icons, zero popup tip bubbles — pure living plasma/silk currents reacting to mic volume & voice state.
 */
const PersistentVoiceOrbInner: React.FC<PersistentVoiceOrbProps> = ({
  theme,
  lang,
  coreState,
  micLevelRef,
  inChat,
  onToggleMic,
  onStopSpeaking,
}) => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [hovered, setHovered] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ theme, coreState, hovered });

  useEffect(() => {
    stateRef.current = { theme, coreState, hovered };
  }, [theme, coreState, hovered]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 60fps continuously flowing plasma / silk-mercury energy orb
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssSize = isMobile ? 64 : 78;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let last = performance.now();
    let t = 0;
    let energy = 0.36;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) {
        last = now;
        return;
      }

      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const { theme: th, coreState: st, hovered: hv } = stateRef.current;
      const isDark = th === 'dark';
      const micBoost = st === 'listening' ? Math.min(1, micLevelRef.current) : 0;

      const targetEnergy =
        st === 'speaking'
          ? 1.05
          : st === 'listening'
            ? 0.78 + micBoost * 0.65
            : st === 'thinking' || st === 'streaming'
              ? 0.74
              : hv
                ? 0.56
                : 0.36;

      energy += (targetEnergy - energy) * (1 - Math.exp(-8 * dt));
      const speed =
        st === 'speaking'
          ? 4.6
          : st === 'listening'
            ? 3.2 + micBoost * 2.4
            : st === 'thinking' || st === 'streaming'
              ? 3.8
              : 1.55;
      t += dt * speed;

      ctx.clearRect(0, 0, cssSize, cssSize);
      const cx = cssSize * 0.5;
      const cy = cssSize * 0.5;
      const orbR = cssSize * (0.33 + Math.sin(t * 1.4) * 0.012 * energy + micBoost * 0.03);

      const rgb = isDark ? '255, 255, 255' : '20, 20, 24';
      const invRgb = isDark ? '54, 57, 64' : '255, 255, 255';

      // 1. Soft outer atmospheric halo
      const halo = ctx.createRadialGradient(cx, cy, orbR * 0.45, cx, cy, cssSize * 0.5);
      halo.addColorStop(0, `rgba(${rgb}, ${(0.18 + energy * 0.18).toFixed(3)})`);
      halo.addColorStop(0.65, `rgba(${rgb}, ${(0.06 + energy * 0.08).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, cssSize, cssSize);

      // 2. Expanding acoustic sonar rings during listening or speaking
      if (st === 'listening' || st === 'speaking') {
        for (let r = 0; r < 2; r++) {
          const p = (t * 0.24 + r * 0.5) % 1;
          const ringR = orbR * (0.98 + p * (0.48 + micBoost * 0.18));
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${rgb}, ${((1 - p) * 0.44).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }

      // 3. Clipped Living Energy Sphere with continuously swirling internal silk-plasma currents
      ctx.save();
      ctx.beginPath();
      const rimSteps = 64;
      for (let i = 0; i <= rimSteps; i++) {
        const a = (i / rimSteps) * Math.PI * 2;
        const wobble =
          (Math.sin(a * 3 + t * 1.2) * 0.55 + Math.cos(a * 5 - t * 1.7) * 0.45) *
          (1.1 + energy * 2.5);
        const rad = orbR + wobble;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const baseGrad = ctx.createRadialGradient(
        cx - orbR * 0.28,
        cy - orbR * 0.28,
        orbR * 0.12,
        cx,
        cy,
        orbR * 1.15
      );
      if (isDark) {
        baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
        baseGrad.addColorStop(0.5, 'rgba(186, 193, 208, 0.56)');
        baseGrad.addColorStop(1, 'rgba(72, 77, 88, 0.72)');
      } else {
        baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        baseGrad.addColorStop(0.42, 'rgba(64, 68, 78, 0.72)');
        baseGrad.addColorStop(1, 'rgba(18, 18, 22, 0.92)');
      }
      ctx.fillStyle = baseGrad;
      ctx.fill();
      ctx.clip();

      const blobs = [
        { ox: 0.42, oy: 0.36, fx: 1.0, fy: 1.3, ph: 0, r: 0.62, a: 0.68 },
        { ox: 0.38, oy: 0.44, fx: -1.4, fy: 0.9, ph: 2.1, r: 0.56, a: 0.52 },
        { ox: 0.34, oy: 0.32, fx: 1.7, fy: -1.2, ph: 4.2, r: 0.48, a: 0.62 },
      ];
      for (const b of blobs) {
        const bx = cx + Math.cos(t * b.fx + b.ph) * orbR * b.ox * (0.65 + energy * 0.45);
        const by = cy + Math.sin(t * b.fy + b.ph) * orbR * b.oy * (0.65 + energy * 0.45);
        const br = orbR * b.r * (0.85 + energy * 0.22);
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        g.addColorStop(0, `rgba(${invRgb}, ${(b.a * 0.9).toFixed(3)})`);
        g.addColorStop(1, `rgba(${invRgb}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx - orbR * 1.4, cy - orbR * 1.4, orbR * 2.8, orbR * 2.8);
      }

      // Luminous silk ribbon filaments flowing across the sphere
      for (let f = 0; f < 3; f++) {
        ctx.beginPath();
        const segs = 36;
        for (let s = 0; s <= segs; s++) {
          const u = s / segs;
          const x = cx - orbR * 1.1 + u * orbR * 2.2;
          const wave =
            Math.sin(u * Math.PI * (2.2 + f * 0.6) + t * (1.5 + f * 0.4) + f * 1.9) *
            orbR *
            (0.16 + energy * 0.28);
          const y = cy + wave + (f - 1) * orbR * 0.14;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.38 + energy * 0.46 - f * 0.08).toFixed(3)})`;
        ctx.lineWidth = 1.6 - f * 0.3;
        ctx.stroke();
      }

      const spec = ctx.createRadialGradient(
        cx - orbR * 0.35,
        cy - orbR * 0.38,
        1,
        cx - orbR * 0.35,
        cy - orbR * 0.38,
        orbR * 0.55
      );
      spec.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = spec;
      ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

      ctx.restore();

      ctx.beginPath();
      for (let i = 0; i <= rimSteps; i++) {
        const a = (i / rimSteps) * Math.PI * 2;
        const wobble =
          (Math.sin(a * 3 + t * 1.2) * 0.55 + Math.cos(a * 5 - t * 1.7) * 0.45) *
          (1.1 + energy * 2.5);
        const rad = orbR + wobble;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${rgb}, ${(0.42 + energy * 0.38).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [isMobile, micLevelRef]);

  const isListening = coreState === 'listening';
  const isSpeaking = coreState === 'speaking';
  const isThinking = coreState === 'thinking' || coreState === 'streaming';

  const t = TRANSLATIONS[lang];
  const captionPack = ORB_CAPTION[lang];
  const caption = isListening
    ? captionPack.listening
    : isSpeaking
      ? captionPack.speaking
      : isThinking
        ? captionPack.thinking
        : captionPack.idle;

  const handleOrbClick = () => {
    if (isSpeaking) {
      onStopSpeaking();
      return;
    }
    onToggleMic();
  };

  const positionClass = isMobile
    ? inChat
      ? 'absolute top-14 right-3'
      : 'absolute bottom-[calc(6.25rem+env(safe-area-inset-bottom))] left-4'
    : 'fixed bottom-[224px] right-8';

  return (
    <div
      className={`pointer-events-none z-30 select-none ${positionClass}`}
      aria-label="Floating AI Voice Assistant Orb"
    >
      <div className="relative flex flex-col items-center">
        <motion.button
          type="button"
          onClick={handleOrbClick}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.94 }}
          title={
            isSpeaking
              ? t.voice.stopReading
              : isListening
                ? t.voice.micStop
                : t.voice.micStart
          }
          aria-label={
            isSpeaking
              ? t.voice.stopReading
              : isListening
                ? t.voice.micStop
                : t.voice.micStart
          }
          className={`pointer-events-auto relative flex cursor-pointer items-center justify-center rounded-full bg-transparent focus:outline-none ${
            isMobile ? 'h-[64px] w-[64px]' : 'h-[78px] w-[78px]'
          }`}
        >
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '100%' }}
            className="pointer-events-none block"
          />
        </motion.button>

        {!inChat && (
          <div className="font-mono-ui pointer-events-none -mt-1 whitespace-nowrap text-[9.5px] tracking-wider text-[var(--text-3)]">
            {caption}
          </div>
        )}
      </div>
    </div>
  );
};

export const PersistentVoiceOrb = React.memo(PersistentVoiceOrbInner);
