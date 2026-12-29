import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, Sparkles, Square, Volume2, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { CoreState, LangCode, ThemeMode, VoiceMood } from '../types/kui';

interface PersistentVoiceOrbProps {
  theme: ThemeMode;
  lang: LangCode;
  coreState: CoreState;
  mood: VoiceMood;
  interimText: string;
  voiceBubbleText: string;
  inChat: boolean;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  onDismissBubble: () => void;
}

const MOOD_BADGE: Record<LangCode, Record<VoiceMood, string>> = {
  zh: {
    cheerful: '✨ 小葵 · 元气',
    excited: '🌟 小葵 · 超开心',
    cozy: '☁️ 小葵 · 贴贴安慰',
    playful: '⚡ 小葵 · 小俏皮',
    shy: '🎀 小葵 · 小害羞',
  },
  en: {
    cheerful: '✨ Kui-chan · Bright',
    excited: '🌟 Kui-chan · Excited',
    cozy: '☁️ Kui-chan · Cozy',
    playful: '⚡ Kui-chan · Playful',
    shy: '🎀 Kui-chan · Shy',
  },
  ja: {
    cheerful: '✨ くいちゃん · 元気',
    excited: '🌟 くいちゃん · わくわく',
    cozy: '☁️ くいちゃん · やさしい',
    playful: '⚡ くいちゃん · いたずら',
    shy: '🎀 くいちゃん · てれ',
  },
  fr: {
    cheerful: '✨ Kui-chan · Joyeuse',
    excited: '🌟 Kui-chan · Ravie',
    cozy: '☁️ Kui-chan · Douce',
    playful: '⚡ Kui-chan · Taquine',
    shy: '🎀 Kui-chan · Timide',
  },
};

const ORB_CAPTION: Record<LangCode, { idle: string; listening: string; thinking: string; speaking: string }> = {
  zh: { idle: '小葵 · VOICE', listening: '聆听中 · 点击结束', thinking: '思考中…', speaking: '播报中 · 点击停止' },
  en: { idle: 'KUI · VOICE', listening: 'LISTENING · TAP', thinking: 'THINKING…', speaking: 'SPEAKING · TAP' },
  ja: { idle: 'くい · VOICE', listening: '聞き取り中', thinking: '考え中…', speaking: '発話中' },
  fr: { idle: 'KUI · VOICE', listening: 'ÉCOUTE…', thinking: 'RÉFLEXION…', speaking: 'PARLE…' },
};

/**
 * Permanent Floating Monochrome Soundwave Voice Orb (小葵 / Kui-chan).
 * - Frameless 60fps Canvas multi-harmonic liquid acoustic sphere reacting to idle / listening / thinking / speaking.
 * - Tap once to start talking; stops automatically after silence OR tap again to finish & trigger AI reply / route jump.
 */
const PersistentVoiceOrbInner: React.FC<PersistentVoiceOrbProps> = ({
  theme,
  lang,
  coreState,
  mood,
  interimText,
  voiceBubbleText,
  inChat,
  onToggleMic,
  onStopSpeaking,
  onDismissBubble,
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

  // 60fps multi-harmonic organic soundwave orb canvas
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
    let phase = 0;
    let energy = 0.2;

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

      const targetEnergy =
        st === 'speaking'
          ? 1.0
          : st === 'listening'
            ? 0.88
            : st === 'thinking' || st === 'streaming'
              ? 0.65
              : hv
                ? 0.42
                : 0.2;

      energy += (targetEnergy - energy) * (1 - Math.exp(-8 * dt));
      const speed =
        st === 'speaking'
          ? 5.4
          : st === 'listening'
            ? 4.2
            : st === 'thinking' || st === 'streaming'
              ? 3.2
              : 1.45;
      phase += dt * speed;

      ctx.clearRect(0, 0, cssSize, cssSize);
      const cx = cssSize * 0.5;
      const cy = cssSize * 0.5;
      const baseR = cssSize * 0.31;

      const strokeRgb = isDark ? '255, 255, 255' : '17, 17, 19';
      const coreFill = isDark ? '#f5f6f8' : '#18181b';

      // Expanding acoustic sonar pulse rings when listening or speaking
      if (st === 'listening' || st === 'speaking') {
        for (let r = 0; r < 2; r++) {
          const p = (phase * 0.28 + r * 0.5) % 1;
          const ringR = baseR * (0.95 + p * 0.68);
          const alpha = (1 - p) * 0.38;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${strokeRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }

      // 3 layered harmonic liquid wave blobs around the orb
      const layers = [
        { freqA: 3, freqB: 5, amp: 3.4, alpha: 0.2, offset: 0, scale: 1.12 },
        { freqA: 4, freqB: 7, amp: 2.8, alpha: 0.34, offset: 1.7, scale: 1.03 },
        { freqA: 2, freqB: 6, amp: 2.2, alpha: 0.58, offset: 3.1, scale: 0.94 },
      ];

      for (const layer of layers) {
        ctx.beginPath();
        const steps = 64;
        for (let i = 0; i <= steps; i++) {
          const ang = (i / steps) * Math.PI * 2;
          const wave =
            Math.sin(ang * layer.freqA + phase + layer.offset) * 0.6 +
            Math.cos(ang * layer.freqB - phase * 1.35 + layer.offset) * 0.4;
          const rad = baseR * layer.scale + wave * layer.amp * energy;
          const x = cx + Math.cos(ang) * rad;
          const y = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(${strokeRgb}, ${(layer.alpha * (0.22 + energy * 0.2)).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${strokeRgb}, ${(layer.alpha * (0.55 + energy * 0.42)).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }

      // Sculpted inner vocal core
      const pulseCore = baseR * (0.64 + Math.sin(phase * 1.8) * 0.055 * energy);
      ctx.beginPath();
      ctx.arc(cx, cy, pulseCore, 0, Math.PI * 2);
      ctx.fillStyle = coreFill;
      ctx.fill();
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [isMobile]);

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

  const showBubble = isListening || isThinking || Boolean(voiceBubbleText);

  // Zero-collision placement:
  // - Desktop: floats gracefully above the bottom-right 3D Mini Globe
  // - Mobile: balances bottom-left above Dock (shifts to top-right under header during active chat)
  const positionClass = isMobile
    ? inChat
      ? 'absolute top-14 right-3'
      : 'absolute bottom-[calc(6.25rem+env(safe-area-inset-bottom))] left-4'
    : 'fixed bottom-[224px] right-8';

  const bubbleAlignClass = isMobile
    ? inChat
      ? 'right-[68px] top-1'
      : 'left-[70px] bottom-1'
    : 'right-[88px] top-1/2 -translate-y-1/2';

  return (
    <div
      className={`pointer-events-none z-30 select-none ${positionClass}`}
      aria-label="Floating AI Voice Assistant Orb"
    >
      <div className="relative flex flex-col items-center">
        {/* Floating Frosted Speech Bubble beside the Soundwave Orb */}
        <AnimatePresence>
          {showBubble && (
            <motion.div
              key="voice-orb-bubble"
              initial={{ opacity: 0, scale: 0.92, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 4 }}
              transition={{ duration: 0.2 }}
              className={`kui-glass pointer-events-auto absolute w-[min(264px,calc(100vw-108px))] rounded-2xl border border-[var(--border-strong)] px-3.5 py-2.5 shadow-lg ${bubbleAlignClass}`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono-ui truncate text-[10px] font-semibold tracking-wider text-[var(--text)]">
                  {isListening
                    ? `🎙️ ${t.voice.micListening}`
                    : isThinking
                      ? `✨ ${t.chat.thinking}`
                      : MOOD_BADGE[lang][mood]}
                </span>
                {!isListening && (
                  <button
                    type="button"
                    onClick={() => {
                      onStopSpeaking();
                      onDismissBubble();
                    }}
                    className="cursor-pointer rounded p-0.5 text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    aria-label="Close voice bubble"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="break-words text-[12.5px] leading-[1.6] text-[var(--text-2)]">
                {isListening ? (
                  interimText ? (
                    <span className="text-[var(--text)]">{interimText}</span>
                  ) : (
                    <span className="ai-shimmer">{t.voice.micListening}</span>
                  )
                ) : isThinking && !voiceBubbleText ? (
                  <span className="ai-shimmer">{captionPack.thinking}</span>
                ) : (
                  <span className="text-[var(--text)]">{voiceBubbleText}</span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Frameless Audio-Reactive Soundwave Orb Button */}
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
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[var(--invert-text)]">
            {isListening ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : isSpeaking ? (
              <Volume2 className="h-4 w-4 animate-pulse" />
            ) : isThinking ? (
              <Sparkles className="h-4 w-4 animate-spin" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </span>
        </motion.button>

        {/* Whisper-Minimal Monospace Caption */}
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
