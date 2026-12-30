import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, Sparkles, X } from 'lucide-react';
import { createPortal } from 'react-dom';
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
    inspectTitle: string;
    modalHint: string;
    sitTab: string;
    talkTab: string;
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
    inspectTitle: '打开 360° 3D 展柜',
    modalHint: '按住 360° 拖拽欣赏 · 点击切换骨骼动作 · ESC 退出',
    sitTab: '坐姿待机',
    talkTab: '接听电话',
  },
  en: {
    quips: {
      idle: 'Sitting right here waiting for you~',
      talkCall: 'Hello~ KuiLab hotline! Ask anything about Linda’s projects or resume below ✨',
      talkGossip: 'Just got off the phone with Linda — check out Play → Fluid GL for live shaders~',
      sitBack: 'Hanging up and sitting right back on the bar~',
    },
    ariaLabel: 'Interact with 3D rigged Kui-chan (click to toggle animations, drag 360°)',
    inspectTitle: 'Open 360° 3D Studio',
    modalHint: 'Drag 360° to orbit · Click to switch animation · ESC to close',
    sitTab: 'Sitting',
    talkTab: 'On Phone',
  },
  ja: {
    quips: {
      idle: 'ここで座って待ってるよ～',
      talkCall: 'もしもし～KuiLabホットラインだよ！林達の作品や履歴書のこと何でも聞いてね ✨',
      talkGossip: '今、林達と電話してたの！Play の流体シェーダーもぜひ試してみて～',
      sitBack: '電話を切って入力バーに戻って座るね～',
    },
    ariaLabel: '3D 小葵と遊ぶ（クリックでアニメ切替・ドラッグで 360° 回転）',
    inspectTitle: '360° 3D スタジオを開く',
    modalHint: 'ドラッグで 360° 回転・クリックでアニメ切替・ESC で閉じる',
    sitTab: '座り待機',
    talkTab: '通話中',
  },
  fr: {
    quips: {
      idle: 'Assise ici à attendre tes questions~',
      talkCall: 'Allô~ Ligne directe KuiLab ! Demande-moi tout sur les projets ou le CV de Linda ✨',
      talkGossip: 'Je viens d’appeler Linda — va jeter un œil à Play → Fluide GL !',
      sitBack: 'Je raccroche et je me rassieds sagement sur la barre~',
    },
    ariaLabel: 'Interagir avec Kui-chan 3D (cliquer pour animer, glisser à 360°)',
    inspectTitle: 'Ouvrir le studio 3D 360°',
    modalHint: 'Glisser à 360° · Cliquer pour changer d’animation · Échap pour fermer',
    sitTab: 'Assise',
    talkTab: 'Au téléphone',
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
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [modalPose, setModalPose] = useState<Xiaokui3DPose>('sit');
  const [modalTick, setModalTick] = useState(0);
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

  useEffect(() => {
    if (!showcaseOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowcaseOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showcaseOpen]);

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
    <>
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
          className="group pointer-events-auto relative"
          data-cursor="3D · POKE"
          aria-label={pack.ariaLabel}
        >
          {/* Hover Expand Button for Full 360° Studio View */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              sfx.tick(740, 0.024);
              setModalPose(pose);
              setShowcaseOpen(true);
            }}
            title={pack.inspectTitle}
            aria-label={pack.inspectTitle}
            className="absolute right-3 top-4 z-30 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-solid)]/90 text-[var(--text-2)] opacity-0 shadow-xs backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100 hover:text-[var(--text)]"
          >
            <Maximize2 className="h-3 w-3" />
          </button>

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

      {/* Full-Size 360° 3D Studio Showcase Modal */}
      {showcaseOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowcaseOpen(false)}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="kui-panel relative flex flex-col items-center overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-solid)]/95 p-5 shadow-2xl"
            >
              <div className="mb-2 flex w-full items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span className="font-mono-ui text-xs font-semibold tracking-[0.14em] text-[var(--text)]">
                    KUI-CHAN · 3D STUDIO
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)]/80 p-0.5">
                    {(['sit', 'talk'] as Xiaokui3DPose[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          sfx.tick(720, 0.022);
                          setModalPose(p);
                        }}
                        className={`font-mono-ui cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] transition ${
                          modalPose === p
                            ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                            : 'text-[var(--text-3)] hover:text-[var(--text)]'
                        }`}
                      >
                        {p === 'sit' ? pack.sitTab : pack.talkTab}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowcaseOpen(false)}
                    aria-label="Close"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <Suspense fallback={<div className="h-[420px] w-[340px]" />}>
                <Xiaokui3DModel
                  pose={modalPose}
                  action={modalPose === 'talk' ? 'talkCall' : 'idle'}
                  actionTick={modalTick}
                  width={isMobile ? 290 : 360}
                  height={isMobile ? 360 : 440}
                  attentive
                  onClickModel={() => {
                    sfx.tick(820, 0.024);
                    setModalPose((prev) => (prev === 'sit' ? 'talk' : 'sit'));
                    setModalTick((n) => n + 1);
                  }}
                />
              </Suspense>

              <p className="font-mono-ui mt-1 text-center text-[10px] tracking-[0.06em] text-[var(--text-3)]">
                {pack.modalHint}
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
