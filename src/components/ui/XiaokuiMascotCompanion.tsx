import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { LangCode, ThemeMode } from '../../types/kui';
import { sfx } from '../../utils/sfx';
import type { Xiaokui3DAction, Xiaokui3DPose, XiaokuiHitZone } from './Xiaokui3DModel';

const Xiaokui3DModel = lazy(() =>
  import('./Xiaokui3DModel').then((m) => ({ default: m.Xiaokui3DModel }))
);

interface XiaokuiMascotCompanionProps {
  lang: LangCode;
  theme: ThemeMode;
  isTyping: boolean;
  isFocused: boolean;
  typingPulse: number;
  onQuickChat: (prompt: string) => void;
}

const COPY: Record<
  LangCode,
  {
    quips: Record<Xiaokui3DAction, string>;
    cursorLabels: Record<XiaokuiHitZone, string>;
    ariaLabel: string;
  }
> = {
  zh: {
    quips: {
      idle: '坐在这里等你提问中～',
      headpat: '唔…被摸头了！好舒服，小葵能量瞬间满格～✨',
      wave: '哈喽！我是小葵，关于林达的项目、简历或技术栈直接问我哦 👋',
      tickle: '呀！别戳小葵小脚啦，会痒得从输入框滑下去的～😆',
      twirl: '嘿嘿～开心原地小跳一下！也可以按住拖我 360° 环视哦 ✨',
      talkCall: '喂喂～接通 KuiLab 专线啦！想看林达的简历还是项目直接打字问我 ✨',
      talkGossip: '嗯哼？刚跟林达通完电话，他说 Work 和 Play 里藏了不少好玩的彩蛋哦～',
      sitBack: '挂掉电话乖乖坐回输入框啦，随时待命～',
    },
    cursorLabels: {
      head: 'PAT · 摸头',
      body: '3D · 互动',
      feet: 'TICKLE · 戳脚',
    },
    ariaLabel: '和 3D 骨骼小葵互动（摸头、点身子打招呼/接电话、戳脚、双击开心欢呼、拖拽 360°）',
  },
  en: {
    quips: {
      idle: 'Sitting right here waiting for you~',
      headpat: 'Mmm~ headpats! Kui-chan energy instantly 100% charged ✨',
      wave: 'Hi there! I’m Kui-chan — ask me anything about Linda or KuiLab below 👋',
      tickle: 'Eek! Don’t tickle my boots, I’ll wiggle right off the bar~ 😆',
      twirl: 'Yay~ Happy little bounce! Drag me anytime to inspect every angle ✨',
      talkCall: 'Hello~ KuiLab hotline! Ask anything about Linda’s projects or resume below ✨',
      talkGossip: 'Just got off the phone with Linda — check out Play → Fluid GL for live shaders~',
      sitBack: 'Hanging up and sitting right back on the bar~',
    },
    cursorLabels: {
      head: 'PAT · HEAD',
      body: '3D · WAVE',
      feet: 'TICKLE',
    },
    ariaLabel: 'Interact with 3D rigged Kui-chan (headpat, wave/phone, tickle feet, double-click spin)',
  },
  ja: {
    quips: {
      idle: 'ここで座って待ってるよ～',
      headpat: 'わぁ…なでなで嬉しい！小葵のエネルギー満タンになったよ～✨',
      wave: 'やっほー！小葵だよ、林達の作品や履歴書のこと何でも聞いてね 👋',
      tickle: 'きゃっ！靴をくすぐらないで～入力バーから落ちちゃうよ！😆',
      twirl: 'わーい！うれしくてぴょんぴょん！ドラッグで 360° 見回せるよ ✨',
      talkCall: 'もしもし～KuiLabホットラインだよ！林達の作品や履歴書のこと何でも聞いてね ✨',
      talkGossip: '今、林達と電話してたの！Play の流体シェーダーもぜひ試してみて～',
      sitBack: '電話を切って入力バーに戻って座るね～',
    },
    cursorLabels: {
      head: 'PAT · なでなで',
      body: '3D · あいさつ',
      feet: 'くすぐり',
    },
    ariaLabel: '3D 小葵と遊ぶ（なでなで・手を振る/通話・くすぐり・ダブルクリック回転）',
  },
  fr: {
    quips: {
      idle: 'Assise ici à attendre tes questions~',
      headpat: 'Mmm~ merci pour les caresses ! Énergie de Kui-chan à 100 % ✨',
      wave: 'Coucou ! Je suis Kui-chan — pose-moi toutes tes questions sur Linda 👋',
      tickle: 'Hihi ! Chatouille pas mes bottes, je vais glisser de la barre~ 😆',
      twirl: 'Youpi~ Petit saut de joie ! Tu peux aussi me faire pivoter à 360° ✨',
      talkCall: 'Allô~ Ligne directe KuiLab ! Demande-moi tout sur les projets ou le CV de Linda ✨',
      talkGossip: 'Je viens d’appeler Linda — va jeter un œil à Play → Fluide GL !',
      sitBack: 'Je raccroche et je me rassieds sagement sur la barre~',
    },
    cursorLabels: {
      head: 'PAT · TÊTE',
      body: '3D · COUCOU',
      feet: 'CHATOUILLE',
    },
    ariaLabel: 'Interagir avec Kui-chan 3D (caresser la tête, saluer/téléphoner, chatouiller, double-clic)',
  },
};

function getTimePeriod(): 'morning' | 'day' | 'evening' | 'night' {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 18) return 'day';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}

const TIME_GREETINGS: Record<LangCode, Record<'morning' | 'day' | 'evening' | 'night', string>> = {
  zh: {
    morning: '早安！新的一天灵感已就绪，想先看看林达的新作品吗？☀️',
    day: '哈喽！我是小葵，关于林达的项目、简历或技术栈直接问我哦 👋',
    evening: '傍晚好～忙了一天，要不要顺便去 Play 玩局流体着色器放松下？🌇',
    night: '夜深啦，还在写代码吗？小葵点亮小台灯陪你一起守夜哦 🌙',
  },
  en: {
    morning: 'Good morning! Fresh ideas are warmed up — ask me anything about KuiLab ☀️',
    day: 'Hi there! I’m Kui-chan — ask me anything about Linda or KuiLab below 👋',
    evening: 'Good evening~ Unwind with the Fluid GL lab or ask about Linda’s projects 🌇',
    night: 'Late-night coding session? Kui-chan is keeping the desk lamp warm for you 🌙',
  },
  ja: {
    morning: 'おはよう！今日もいいアイデアが出そう、何でも聞いてね ☀️',
    day: 'やっほー！小葵だよ、林達の作品や履歴書のこと何でも聞いてね 👋',
    evening: 'こんばんは～一日の終わりに Play の流体シェーダーで遊んでく？🌇',
    night: '夜更かしコーディング中？小葵もそばで見守ってるよ 🌙',
  },
  fr: {
    morning: 'Bonjour ! Les idées sont prêtes — demande-moi tout sur KuiLab ☀️',
    day: 'Coucou ! Je suis Kui-chan — pose-moi toutes tes questions sur Linda 👋',
    evening: 'Bonsoir~ Détends-toi avec Play → Fluide GL ou explore nos projets 🌇',
    night: 'Session de code nocturne ? Kui-chan veille avec toi sous la lampe 🌙',
  },
};

/**
 * Interactive 3D Skeletal Xiaokui perched right on the Hero command bar.
 * - Multi-zone 3D raycast interaction: headpat (click/rub), wave / phone call (torso),
 *   playful foot tickle (feet), double-click 360° twirl, day-night greetings,
 *   procedural Foley audio, and remote `kui:mascot-cmd` geek terminal commands.
 */
export const XiaokuiMascotCompanion: React.FC<XiaokuiMascotCompanionProps> = ({
  lang,
  theme,
  isTyping,
  isFocused,
  typingPulse,
}) => {
  const pack = COPY[lang];
  const [pose, setPose] = useState<Xiaokui3DPose>('sit');
  const [action, setAction] = useState<Xiaokui3DAction>('idle');
  const [actionTick, setActionTick] = useState(0);
  const [bubbleText, setBubbleText] = useState('');
  const [hoverZone, setHoverZone] = useState<XiaokuiHitZone | null>(null);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const bodyCycleRef = useRef(0);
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

  const showBubble = (text: string, ms: number) => {
    setBubbleText(text);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setBubbleText(''), ms);
  };

  const handleZoneInteract = (zone: XiaokuiHitZone, kind: 'click' | 'dblclick' | 'rub') => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);

    if (kind === 'dblclick') {
      sfx.foleyTwirl();
      setAction('twirl');
      setActionTick((n) => n + 1);
      showBubble(pack.quips.twirl, 2600);
      return;
    }

    if (zone === 'head' || kind === 'rub') {
      sfx.foleyHeadpat();
      setPose('sit');
      setAction('headpat');
      setActionTick((n) => n + 1);
      showBubble(pack.quips.headpat, 2800);
      resetTimerRef.current = window.setTimeout(() => setAction('idle'), 2600);
      return;
    }

    if (zone === 'feet') {
      sfx.foleyTickle();
      setPose('sit');
      setAction('tickle');
      setActionTick((n) => n + 1);
      showBubble(pack.quips.tickle, 2600);
      resetTimerRef.current = window.setTimeout(() => setAction('idle'), 2000);
      return;
    }

    // Body zone: if currently standing on phone, sit back; otherwise alternate seated wave & phone call!
    if (pose === 'talk') {
      sfx.tick(720, 0.024);
      setPose('sit');
      setAction('sitBack');
      setActionTick((n) => n + 1);
      showBubble(pack.quips.sitBack, 2200);
      resetTimerRef.current = window.setTimeout(() => setAction('idle'), 2200);
      return;
    }

    const step = bodyCycleRef.current % 3;
    bodyCycleRef.current += 1;

    if (step === 0) {
      sfx.foleyWave();
      setPose('sit');
      setAction('wave');
      setActionTick((n) => n + 1);
      showBubble(TIME_GREETINGS[lang][getTimePeriod()], 3100);
      resetTimerRef.current = window.setTimeout(() => setAction('idle'), 2800);
    } else {
      const nextTalk: Xiaokui3DAction = step === 1 ? 'talkCall' : 'talkGossip';
      sfx.tick(880, 0.026);
      setPose('talk');
      setAction(nextTalk);
      setActionTick((n) => n + 1);
      showBubble(pack.quips[nextTalk], 3200);
      resetTimerRef.current = window.setTimeout(() => {
        setPose('sit');
        setAction('idle');
      }, 8500);
    }
  };

  // Remote geek-shell control listener (`pat` / `wave` / `twirl` / `tickle`)
  const interactRef = useRef(handleZoneInteract);
  interactRef.current = handleZoneInteract;

  useEffect(() => {
    const onMascotCmd = (e: Event) => {
      const cmd = (e as CustomEvent<string>).detail;
      if (cmd === 'pat') interactRef.current('head', 'click');
      else if (cmd === 'wave') {
        bodyCycleRef.current = 0;
        interactRef.current('body', 'click');
      } else if (cmd === 'twirl') interactRef.current('body', 'dblclick');
      else if (cmd === 'tickle') interactRef.current('feet', 'click');
    };
    window.addEventListener('kui:mascot-cmd', onMascotCmd);
    return () => window.removeEventListener('kui:mascot-cmd', onMascotCmd);
  }, []);

  const attentive = isFocused || isTyping;
  const w = isMobile ? 120 : 148;
  const h = isMobile ? 154 : 196;

  // Seated pose rests hips flush right on the command bar top border without dangling below the bar
  const offsetClass =
    pose === 'sit'
      ? 'bottom-[calc(100%-62px)] right-[38px] sm:bottom-[calc(100%-78px)] sm:right-[42px]'
      : 'bottom-[calc(100%-16px)] right-[38px] sm:bottom-[calc(100%-20px)] sm:right-[42px]';

  const cursorLabel = hoverZone ? pack.cursorLabels[hoverZone] : pack.cursorLabels.body;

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
        data-cursor={cursorLabel}
        aria-label={pack.ariaLabel}
      >
        <Suspense
          fallback={
            <div style={{ width: `${w}px`, height: `${h}px` }} aria-hidden="true" />
          }
        >
          <Xiaokui3DModel
            pose={pose}
            action={action}
            actionTick={actionTick}
            typingPulse={typingPulse}
            theme={theme}
            width={w}
            height={h}
            attentive={attentive}
            onZoneInteract={handleZoneInteract}
            onHoverZone={setHoverZone}
          />
        </Suspense>
      </div>
    </div>
  );
};
