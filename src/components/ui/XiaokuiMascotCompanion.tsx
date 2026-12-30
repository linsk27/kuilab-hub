import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { LangCode } from '../../types/kui';
import { sfx } from '../../utils/sfx';
import type { Xiaokui3DAction, Xiaokui3DPose } from './Xiaokui3DModel';

const Xiaokui3DModel = lazy(() =>
  import('./Xiaokui3DModel').then((m) => ({ default: m.Xiaokui3DModel }))
);

interface XiaokuiMascotCompanionProps {
  lang: LangCode;
  isTyping: boolean;
  isFocused: boolean;
  onQuickChat: (prompt: string) => void;
}

const COPY: Record<
  LangCode,
  {
    quips: Record<Xiaokui3DAction, string>;
    ariaLabel: string;
  }
> = {
  zh: {
    quips: {
      idle: '坐在这里等你提问中～',
      talkCall: '喂喂～接通 KuiLab 专线啦！想看林达的简历还是项目直接打字问我 ✨',
      talkGossip: '嗯哼？刚跟林达通完电话，他说 Work 和 Play 里藏了不少好玩的彩蛋哦～',
      sitBack: '挂掉电话乖乖坐回输入框啦，随时待命～',
    },
    ariaLabel: '和 3D 骨骼动画小葵互动（点击切接电话/坐姿，拖拽 360° 旋转）',
  },
  en: {
    quips: {
      idle: 'Sitting right here waiting for you~',
      talkCall: 'Hello~ KuiLab hotline! Ask anything about Linda’s projects or resume below ✨',
      talkGossip: 'Just got off the phone with Linda — check out Play → Fluid GL for live shaders~',
      sitBack: 'Hanging up and sitting right back on the bar~',
    },
    ariaLabel: 'Interact with 3D rigged Kui-chan (click to toggle animations, drag 360°)',
  },
  ja: {
    quips: {
      idle: 'ここで座って待ってるよ～',
      talkCall: 'もしもし～KuiLabホットラインだよ！林達の作品や履歴書のこと何でも聞いてね ✨',
      talkGossip: '今、林達と電話してたの！Play の流体シェーダーもぜひ試してみて～',
      sitBack: '電話を切って入力バーに戻って座るね～',
    },
    ariaLabel: '3D 小葵と遊ぶ（クリックでアニメ切替・ドラッグで 360° 回転）',
  },
  fr: {
    quips: {
      idle: 'Assise ici à attendre tes questions~',
      talkCall: 'Allô~ Ligne directe KuiLab ! Demande-moi tout sur les projets ou le CV de Linda ✨',
      talkGossip: 'Je viens d’appeler Linda — va jeter un œil à Play → Fluide GL !',
      sitBack: 'Je raccroche et je me rassieds sagement sur la barre~',
    },
    ariaLabel: 'Interagir avec Kui-chan 3D (cliquer pour animer, glisser à 360°)',
  },
};

const BURST_ANGLES = [
  { x: -38, y: -32, s: 1.0 },
  { x: 38, y: -36, s: 0.9 },
  { x: -46, y: -4, s: 0.78 },
  { x: 46, y: -6, s: 0.85 },
  { x: -18, y: -50, s: 0.82 },
  { x: 20, y: -48, s: 0.92 },
];

/**
 * Real Skeletal-Rigged 3D Xiaokui perched right on the Hero command bar.
 * - Defaults to smooth Mixamo `sitting` idle animation with live head-bone cursor tracking.
 * - Clicking smoothly crossfades into Mixamo `Talking On Phone` with a 3s auto-fading whisper bubble,
 *   then returns to `sitting` after 8.5s (or immediately if clicked again).
 */
export const XiaokuiMascotCompanion: React.FC<XiaokuiMascotCompanionProps> = ({
  lang,
  isTyping,
  isFocused,
}) => {
  const pack = COPY[lang];
  const [pose, setPose] = useState<Xiaokui3DPose>('sit');
  const [action, setAction] = useState<Xiaokui3DAction>('idle');
  const [actionTick, setActionTick] = useState(0);
  const [bubbleText, setBubbleText] = useState('');
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const talkCountRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handleModelClick = () => {
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);

    if (pose === 'sit') {
      const nextAction: Xiaokui3DAction =
        talkCountRef.current % 2 === 0 ? 'talkCall' : 'talkGossip';
      talkCountRef.current += 1;

      sfx.tick(860, 0.026);
      setPose('talk');
      setAction(nextAction);
      setActionTick((n) => n + 1);
      setBubbleText(pack.quips[nextAction]);

      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleText('');
      }, 3200);

      resetTimerRef.current = window.setTimeout(() => {
        setPose('sit');
        setAction('idle');
      }, 8500);
    } else {
      sfx.tick(720, 0.024);
      setPose('sit');
      setAction('sitBack');
      setActionTick((n) => n + 1);
      setBubbleText(pack.quips.sitBack);

      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleText('');
      }, 2200);
    }
  };

  const attentive = isFocused || isTyping;
  const w = isMobile ? 120 : 148;
  const h = isMobile ? 154 : 196;

  // Seated pose rests hips flush right on the command bar top border without dangling below the bar
  const offsetClass =
    pose === 'sit'
      ? 'bottom-[calc(100%-62px)] right-[38px] sm:bottom-[calc(100%-78px)] sm:right-[42px]'
      : 'bottom-[calc(100%-16px)] right-[38px] sm:bottom-[calc(100%-20px)] sm:right-[42px]';

  return (
    <div
      className={`pointer-events-none absolute z-20 transition-[bottom,right] duration-500 ease-out ${offsetClass}`}
    >
      {/* Ephemeral Whisper Speech Bubble (auto-fades cleanly) */}
      <AnimatePresence>
        {bubbleText && (
          <motion.div
            key={`quip-${actionTick}`}
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute bottom-[calc(100%-10px)] right-0 w-52 rounded-2xl rounded-br-sm border border-[var(--border-strong)] bg-[var(--surface-solid)]/94 px-3 py-2 shadow-md backdrop-blur-md sm:left-14 sm:right-auto sm:w-64 sm:rounded-bl-sm sm:rounded-br-2xl"
          >
            <p className="text-[11.5px] leading-relaxed text-[var(--text)]">{bubbleText}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Rigged 3D Xiaokui */}
      <div
        className="pointer-events-auto relative"
        data-cursor="3D · POKE"
        aria-label={pack.ariaLabel}
      >
        {/* Radial Golden Starlight Burst on Click */}
        <AnimatePresence>
          {actionTick > 0 && (
            <div
              key={`burst-${actionTick}`}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-30"
            >
              {BURST_ANGLES.map((p, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
                  animate={{ x: p.x, y: p.y, opacity: 0, scale: p.s * 1.15 }}
                  transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute text-amber-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </motion.span>
              ))}
            </div>
          )}
        </AnimatePresence>

        <Suspense
          fallback={
            <div style={{ width: `${w}px`, height: `${h}px` }} aria-hidden="true" />
          }
        >
          <Xiaokui3DModel
            pose={pose}
            action={action}
            actionTick={actionTick}
            width={w}
            height={h}
            attentive={attentive}
            onClickModel={handleModelClick}
          />
        </Suspense>
      </div>
    </div>
  );
};
