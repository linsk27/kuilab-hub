import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, X } from 'lucide-react';
import type { VoiceErrorKind } from '../hooks/useVoiceAssistant';
import { TRANSLATIONS } from '../i18n/translations';
import type { CoreState, LangCode, ThemeMode, VoiceMood } from '../types/kui';

interface PersistentVoiceOrbProps {
  theme: ThemeMode;
  lang: LangCode;
  coreState: CoreState;
  mood: VoiceMood;
  interimText: string;
  voiceBubbleText: string;
  voiceError: VoiceErrorKind;
  inChat: boolean;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  onDismissBubble: () => void;
  onVoiceTextSubmit: (text: string) => void;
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

const ORB_CAPTION: Record<
  LangCode,
  { idle: string; listening: string; thinking: string; speaking: string }
> = {
  zh: {
    idle: '小葵 · 能量球',
    listening: '聆听中 · 点击结束',
    thinking: '小葵思考中…',
    speaking: '播报中 · 点击停止',
  },
  en: {
    idle: 'KUI · ORB',
    listening: 'LISTENING · TAP',
    thinking: 'THINKING…',
    speaking: 'SPEAKING · TAP',
  },
  ja: {
    idle: 'くい · ORB',
    listening: '聞き取り中',
    thinking: '考え中…',
    speaking: '発話中',
  },
  fr: {
    idle: 'KUI · ORB',
    listening: 'ÉCOUTE…',
    thinking: 'RÉFLEXION…',
    speaking: 'PARLE…',
  },
};

const ERROR_COPY: Record<
  LangCode,
  { network: string; denied: string; unsupported: string; noSpeech: string; quickPlaceholder: string }
> = {
  zh: {
    network:
      'Chrome 语音识别连不上谷歌语音服务啦～建议换 Edge / Safari，或直接在这儿打字，小葵照样用语音回复并带你跳转！',
    denied: '还没拿到麦克风权限呢～允许权限后再点能量球，或直接在这打字让小葵开口！',
    unsupported: '当前浏览器不支持语音输入～直接在这儿打字，小葵用二次元语音回复你哒！',
    noSpeech: '刚才没听到声音呢～贴近麦克风再试一次，或直接打字和小葵语音聊！',
    quickPlaceholder: '直接发一句话让小葵语音回复…',
  },
  en: {
    network:
      'Browser speech service couldn’t connect — try Edge/Safari, or type right here for instant voice reply & navigation!',
    denied: 'Mic permission is blocked — allow mic access or type right here to hear Kui-chan!',
    unsupported: 'Speech input isn’t supported here — type below and Kui-chan will still speak back!',
    noSpeech: 'Didn’t catch any audio — tap the orb to try again, or type right here!',
    quickPlaceholder: 'Type to talk with Kui-chan…',
  },
  ja: {
    network:
      '音声認識サービスに接続できませんでした。Edge/Safari を使うか、ここから入力すれば音声で返事するよ！',
    denied: 'マイク権限が必要です。許可するか、下から入力してね！',
    unsupported: 'このブラウザは音声入力未対応だよ。ここから入力すれば声で答えるね！',
    noSpeech: '声が聞こえなかったよ〜もう一度タップするか、下から話しかけてね！',
    quickPlaceholder: 'くいちゃんに話しかける…',
  },
  fr: {
    network:
      'Le service vocal du navigateur est inaccessible — essaie Edge/Safari ou écris ici pour une réponse vocale !',
    denied: 'Autorise le micro ou écris directement ici pour entendre Kui-chan !',
    unsupported: 'Saisie vocale indisponible ici — écris ci-dessous et Kui-chan te répondra à voix haute !',
    noSpeech: 'Je n’ai rien entendu — retouche l’orbe ou écris un petit mot ici !',
    quickPlaceholder: 'Écrire à Kui-chan…',
  },
};

/**
 * Pure Continuously Flowing Monochrome Energy Orb (小葵 · Kui-chan).
 * Zero icons inside — 60fps swirling internal silk-plasma currents + reactive harmonic waves.
 */
const PersistentVoiceOrbInner: React.FC<PersistentVoiceOrbProps> = ({
  theme,
  lang,
  coreState,
  mood,
  interimText,
  voiceBubbleText,
  voiceError,
  inChat,
  onToggleMic,
  onStopSpeaking,
  onDismissBubble,
  onVoiceTextSubmit,
}) => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [hovered, setHovered] = useState(false);
  const [quickText, setQuickText] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ theme, coreState, hovered, interimLen: 0 });

  useEffect(() => {
    stateRef.current = { theme, coreState, hovered, interimLen: interimText.length };
  }, [theme, coreState, hovered, interimText]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 60fps continuously flowing plasma / silk-mercury energy orb (zero icons!)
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
    let energy = 0.35;
    let lastLen = 0;
    let wordKick = 0;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) {
        last = now;
        return;
      }

      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const { theme: th, coreState: st, hovered: hv, interimLen } = stateRef.current;
      const isDark = th === 'dark';

      if (interimLen !== lastLen) {
        if (interimLen > lastLen) wordKick = 1;
        lastLen = interimLen;
      }
      wordKick *= Math.exp(-5 * dt);

      const targetEnergy =
        st === 'speaking'
          ? 1.0
          : st === 'listening'
            ? 0.85 + wordKick * 0.35
            : st === 'thinking' || st === 'streaming'
              ? 0.72
              : hv
                ? 0.56
                : 0.36;

      energy += (targetEnergy - energy) * (1 - Math.exp(-7 * dt));
      const speed =
        st === 'speaking'
          ? 4.4
          : st === 'listening'
            ? 3.4 + wordKick * 1.6
            : st === 'thinking' || st === 'streaming'
              ? 3.8
              : 1.55;
      t += dt * speed;

      ctx.clearRect(0, 0, cssSize, cssSize);
      const cx = cssSize * 0.5;
      const cy = cssSize * 0.5;
      const orbR = cssSize * (0.33 + Math.sin(t * 1.4) * 0.012 * energy);

      const rgb = isDark ? '255, 255, 255' : '20, 20, 24';
      const invRgb = isDark ? '54, 57, 64' : '255, 255, 255';

      // 1. Soft outer atmospheric halo
      const halo = ctx.createRadialGradient(cx, cy, orbR * 0.45, cx, cy, cssSize * 0.5);
      halo.addColorStop(0, `rgba(${rgb}, ${(0.18 + energy * 0.16).toFixed(3)})`);
      halo.addColorStop(0.65, `rgba(${rgb}, ${(0.06 + energy * 0.07).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, cssSize, cssSize);

      // 2. Expanding sonar wave rings when listening or speaking
      if (st === 'listening' || st === 'speaking') {
        for (let r = 0; r < 2; r++) {
          const p = (t * 0.24 + r * 0.5) % 1;
          const ringR = orbR * (0.98 + p * 0.52);
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${rgb}, ${((1 - p) * 0.42).toFixed(3)})`;
          ctx.lineWidth = 1.2;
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
          (1.1 + energy * 2.4);
        const rad = orbR + wobble;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      // Base translucent glass sphere fill
      const baseGrad = ctx.createRadialGradient(
        cx - orbR * 0.28,
        cy - orbR * 0.28,
        orbR * 0.12,
        cx,
        cy,
        orbR * 1.15
      );
      if (isDark) {
        baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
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

      // Flowing internal plasma blobs orbiting inside the sphere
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
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.38 + energy * 0.45 - f * 0.08).toFixed(3)})`;
        ctx.lineWidth = 1.6 - f * 0.3;
        ctx.stroke();
      }

      // Specular top-left glass reflection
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

      // Crisp specular outer rim
      ctx.beginPath();
      for (let i = 0; i <= rimSteps; i++) {
        const a = (i / rimSteps) * Math.PI * 2;
        const wobble =
          (Math.sin(a * 3 + t * 1.2) * 0.55 + Math.cos(a * 5 - t * 1.7) * 0.45) *
          (1.1 + energy * 2.4);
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
  }, [isMobile]);

  const isListening = coreState === 'listening';
  const isSpeaking = coreState === 'speaking';
  const isThinking = coreState === 'thinking' || coreState === 'streaming';

  const t = TRANSLATIONS[lang];
  const captionPack = ORB_CAPTION[lang];
  const errPack = ERROR_COPY[lang];
  const caption = isListening
    ? captionPack.listening
    : isSpeaking
      ? captionPack.speaking
      : isThinking
        ? captionPack.thinking
        : captionPack.idle;

  const hasError = voiceError !== 'none';
  const errorMessage =
    voiceError === 'network'
      ? errPack.network
      : voiceError === 'denied'
        ? errPack.denied
        : voiceError === 'unsupported'
          ? errPack.unsupported
          : voiceError === 'no-speech'
            ? errPack.noSpeech
            : '';

  const handleOrbClick = () => {
    if (isSpeaking) {
      onStopSpeaking();
      return;
    }
    onToggleMic();
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickText.trim();
    if (!text) return;
    setQuickText('');
    onVoiceTextSubmit(text);
  };

  const showBubble = isListening || isThinking || Boolean(voiceBubbleText) || hasError;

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
        {/* Floating Frosted Speech Bubble beside the Energy Orb */}
        <AnimatePresence>
          {showBubble && (
            <motion.div
              key="voice-orb-bubble"
              initial={{ opacity: 0, scale: 0.92, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 4 }}
              transition={{ duration: 0.2 }}
              className={`kui-glass pointer-events-auto absolute w-[min(276px,calc(100vw-108px))] rounded-2xl border border-[var(--border-strong)] px-3.5 py-2.5 shadow-lg ${bubbleAlignClass}`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono-ui truncate text-[10px] font-semibold tracking-wider text-[var(--text)]">
                  {isListening
                    ? `◌ ${t.voice.micListening}`
                    : isThinking
                      ? `✦ ${t.chat.thinking}`
                      : hasError
                        ? '✦ 小葵 · 语音提示'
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
                ) : hasError && !voiceBubbleText ? (
                  <span className="text-[var(--text-2)]">{errorMessage}</span>
                ) : (
                  <span className="text-[var(--text)]">{voiceBubbleText}</span>
                )}
              </div>

              {/* Instant Voice-Mode Fallback Input whenever browser STT is unavailable/blocked */}
              {hasError && !isListening && !isThinking && (
                <form
                  onSubmit={handleQuickSubmit}
                  className="mt-2 flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1"
                >
                  <input
                    type="text"
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    placeholder={errPack.quickPlaceholder}
                    className="w-full bg-transparent px-2 py-1 text-[13px] text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!quickText.trim()}
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--invert-bg)] text-[var(--invert-text)] disabled:opacity-30"
                    aria-label="Send voice message"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pure Frameless Flowing Energy Orb Button (ZERO Mic / Play Icons!) */}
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
