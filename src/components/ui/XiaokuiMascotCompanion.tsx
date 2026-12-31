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
      tickle: '呀！别戳小脚啦，痒得小葵原地开合跳啦～😆',
      twirl: '耶！太开心啦～全骨骼欢呼模式启动 ✨',
      talkCall: '喂喂～接通 KuiLab 专线啦！想看林达的简历还是项目直接打字问我 ✨',
      talkGossip: '嗯哼？刚跟林达通完电话，他说 Work 和 Play 里藏了不少好玩的彩蛋哦～',
      sitBack: '好啦乖乖坐回输入框上，随时待命～',
      excited: '耶！太开心啦～收到来自你的元气暴击 ✨',
      jump: '嘿咻嘿咻！做组开合跳热个身，再继续写代码 💪',
      run: '全速奔跑中！小葵正在知识库里帮你狂奔找灵感 🏃‍♀️',
      lay: '唔…被摸得太舒服，小葵直接在输入框上躺平充电啦～💤',
    },
    cursorLabels: {
      head: 'PAT · 摸头',
      body: '3D · 互动',
      feet: 'JUMP · 戳脚',
    },
    ariaLabel: '和 3D 骨骼小葵互动（摸头/躺平、点身子切换真动捕、戳脚跳跳、双击欢呼、拖拽 360°）',
  },
  en: {
    quips: {
      idle: 'Sitting right here waiting for you~',
      headpat: 'Mmm~ headpats! Kui-chan energy instantly 100% charged ✨',
      wave: 'Hi there! I’m Kui-chan — ask me anything about Linda or KuiLab below 👋',
      tickle: 'Eek! Tickled my boots — jumping jacks mode activated~ 😆',
      twirl: 'Yay!! Full-body celebration mode unlocked ✨',
      talkCall: 'Hello~ KuiLab hotline! Ask anything about Linda’s projects or resume below ✨',
      talkGossip: 'Just got off the phone with Linda — check out Play → Fluid GL for live shaders~',
      sitBack: 'Sitting right back on the command bar, ready anytime~',
      excited: 'Woohoo!! Pure excitement mode — let’s build something awesome ✨',
      jump: 'Hop, cross, jump! Quick warm-up right on the bar 💪',
      run: 'Full sprint! Racing through KuiLab’s knowledge base for you 🏃‍♀️',
      lay: 'So cozy~ lounging right on top of the bar to recharge 💤',
    },
    cursorLabels: {
      head: 'PAT · HEAD',
      body: '3D · PLAY',
      feet: 'JUMP',
    },
    ariaLabel: 'Interact with 3D rigged Kui-chan (headpat/lounge, body mocap cycle, feet jump, double-click cheer)',
  },
  ja: {
    quips: {
      idle: 'ここで座って待ってるよ～',
      headpat: 'わぁ…なでなで嬉しい！小葵のエネルギー満タンになったよ～✨',
      wave: 'やっほー！小葵だよ、林達の作品や履歴書のこと何でも聞いてね 👋',
      tickle: 'きゃっ！くすぐったくてジャンプしちゃうよ～😆',
      twirl: 'わーい！うれしくて全力ガッツポーズ ✨',
      talkCall: 'もしもし～KuiLabホットラインだよ！林達の作品や履歴書のこと何でも聞いてね ✨',
      talkGossip: '今、林達と電話してたの！Play の流体シェーダーもぜひ試してみて～',
      sitBack: '入力バーに戻ってちょこんと座るね～',
      excited: 'やったー！テンション MAX だよ～✨',
      jump: 'いち、に！バーの上でジャンプ運動中 💪',
      run: '全力ダッシュ中！知識ベースを駆け抜けてるよ 🏃‍♀️',
      lay: 'ふぅ…気持ちよくて入力バーの上でごろーん充電中～💤',
    },
    cursorLabels: {
      head: 'PAT · なでなで',
      body: '3D · モーション',
      feet: 'ジャンプ',
    },
    ariaLabel: '3D 小葵と遊ぶ（なでなで・ごろーん・ジャンプ・全力ダッシュ・歓声）',
  },
  fr: {
    quips: {
      idle: 'Assise ici à attendre tes questions~',
      headpat: 'Mmm~ merci pour les caresses ! Énergie de Kui-chan à 100 % ✨',
      wave: 'Coucou ! Je suis Kui-chan — pose-moi toutes tes questions sur Linda 👋',
      tickle: 'Hihi ! Chatouille pas mes bottes, je saute partout~ 😆',
      twirl: 'Youpi !! Mode célébration activé à 100 % ✨',
      talkCall: 'Allô~ Ligne directe KuiLab ! Demande-moi tout sur les projets ou le CV de Linda ✨',
      talkGossip: 'Je viens d’appeler Linda — va jeter un œil à Play → Fluide GL !',
      sitBack: 'Je me rassieds sagement sur la barre, prête à t’aider~',
      excited: 'Génial !! Trop contente de te voir sur KuiLab ✨',
      jump: 'Et hop ! Petit échauffement sauté sur la barre 💪',
      run: 'Sprint à fond ! Je cours chercher les infos dans la base 🏃‍♀️',
      lay: 'Trop bien~ petite pause allongée sur la barre pour recharger 💤',
    },
    cursorLabels: {
      head: 'PAT · TÊTE',
      body: '3D · MOTION',
      feet: 'SAUT',
    },
    ariaLabel: 'Interagir avec Kui-chan 3D (caresser, s’allonger, sauter, courir, célébrer)',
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
  const [runFacing, setRunFacing] = useState<-1 | 0 | 1>(0);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const bodyCycleRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const wakeTimerRef = useRef<number | null>(null);
  const runnerWrapRef = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<Xiaokui3DPose>(pose);
  const actionRef = useRef<Xiaokui3DAction>(action);
  const focusedRef = useRef<boolean>(isFocused);
  poseRef.current = pose;
  actionRef.current = action;
  focusedRef.current = isFocused;

  const runMotionRef = useRef<{
    phase: 'idle' | 'patrol' | 'chase' | 'returning';
    x: number;
    targetX: number;
    dir: -1 | 1;
    lastCursorInsideAt: number;
    pendingPose: Xiaokui3DPose;
    pendingAction: Xiaokui3DAction;
    pendingDuration: number;
    pendingText?: string;
  }>({
    phase: 'idle',
    x: 0,
    targetX: 0,
    dir: -1,
    lastCursorInsideAt: 0,
    pendingPose: 'sit',
    pendingAction: 'idle',
    pendingDuration: 2200,
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      if (wakeTimerRef.current) window.clearTimeout(wakeTimerRef.current);
    };
  }, []);

  // Keep Xiaokui calmly perched wherever she ran to (no forced return-home teleport or reset)

  // Global mouse-follow sensor along the Hero command bar: glide cursor across bar and Xiaokui chases it!
  useEffect(() => {
    if (isMobile) return;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (focusedRef.current) return;
      const wrap = runnerWrapRef.current;
      const parent = wrap?.parentElement;
      if (!wrap || !parent) return;

      const m = runMotionRef.current;
      // Never interrupt explicit clicked performances (talk/jump/lay/excited/patrol)
      if (m.phase === 'patrol') return;
      if (poseRef.current !== 'sit' && poseRef.current !== 'run') return;
      if (poseRef.current === 'sit' && actionRef.current !== 'idle') return;

      const rect = parent.getBoundingClientRect();
      const insideX = e.clientX >= rect.left - 28 && e.clientX <= rect.right + 28;
      const insideY = e.clientY >= rect.top - 115 && e.clientY <= rect.bottom + 42;
      if (!insideX || !insideY) return;

      m.lastCursorInsideAt = performance.now();

      const homeCenterX = rect.right - 42 - 74; // right-[42px] + half of 148px canvas
      const minX = -Math.max(180, Math.min(310, rect.width - 140));
      const desiredX = Math.max(minX, Math.min(14, e.clientX - homeCenterX));
      m.targetX = desiredX;

      const delta = desiredX - m.x;
      // 54px deadzone around Xiaokui so hovering directly on her to click/pat never makes her run away
      if (Math.abs(delta) > 54) {
        const nextDir: -1 | 1 = delta < 0 ? -1 : 1;
        if (m.phase !== 'chase' || m.dir !== nextDir) {
          m.phase = 'chase';
          m.dir = nextDir;
          setRunFacing(nextDir);
        }
        if (poseRef.current !== 'run') {
          setPose('run');
          setAction('idle');
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [isMobile]);

  // Physical horizontal running loop (patrol + cursor chase + real run-back reset to home perch!)
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const m = runMotionRef.current;
      const wrap = runnerWrapRef.current;

      if (m.phase === 'idle') {
        return;
      }

      const maxLeft = isMobile ? -155 : -270;
      const speed =
        m.phase === 'returning'
          ? isMobile
            ? 135
            : 175
          : m.phase === 'chase'
            ? 180
            : isMobile
              ? 105
              : 138;

      if (m.phase === 'chase') {
        const diff = m.targetX - m.x;
        if (Math.abs(diff) <= 14) {
          // Caught up to cursor! Pause right beside it and sit down cleanly
          m.phase = 'idle';
          setRunFacing(0);
          if (poseRef.current !== 'sit') {
            setPose('sit');
            setAction('idle');
          }
        } else {
          const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
          const nextDir: -1 | 1 = diff < 0 ? -1 : 1;
          if (m.dir !== nextDir) {
            m.dir = nextDir;
            setRunFacing(nextDir);
          }
          m.x += step;
        }
      } else if (m.phase === 'patrol') {
        m.x += m.dir * speed * dt;
        if (m.x <= maxLeft) {
          m.x = maxLeft;
          m.dir = 1;
          setRunFacing(1);
        } else if (m.x >= 0) {
          m.x = 0;
          m.dir = -1;
          setRunFacing(-1);
        }
      } else if (m.phase === 'returning') {
        if (m.x < 0) {
          m.dir = 1;
          m.x = Math.min(0, m.x + speed * dt);
        } else {
          m.dir = -1;
          m.x = Math.max(0, m.x - speed * dt);
        }

        // Arrived back at home perch -> smoothly transition into pending pose (default: sit)!
        if (Math.abs(m.x) <= 0.5) {
          m.x = 0;
          m.phase = 'idle';
          setRunFacing(0);
          if (wrap) wrap.style.transform = 'translate3d(0px, 0px, 0px)';

          const nextP = m.pendingPose;
          const nextA = m.pendingAction;
          const dur = m.pendingDuration;
          const txt = m.pendingText;
          setPose(nextP);
          setAction(nextA);
          setActionTick((n) => n + 1);
          if (txt) showBubble(txt, Math.min(3400, dur));
          if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
          if (nextP !== 'sit') {
            resetTimerRef.current = window.setTimeout(() => {
              setPose('sit');
              setAction('idle');
            }, dur);
          } else {
            resetTimerRef.current = window.setTimeout(() => setAction('idle'), dur);
          }
          return;
        }
      }

      if (wrap) {
        wrap.style.transform = `translate3d(${m.x.toFixed(1)}px, 0px, 0px)`;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isMobile]);

  const showBubble = (text: string, ms: number) => {
    setBubbleText(text);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setBubbleText(''), ms);
  };

  const triggerMocapPose = (nextPose: Xiaokui3DPose, nextAction: Xiaokui3DAction, durationMs: number, customText?: string) => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    if (wakeTimerRef.current) window.clearTimeout(wakeTimerRef.current);

    // Anatomical staging: NEVER snap directly from lying flat (`lay`) into standing/running/jumping/excited — sit up first!
    if (poseRef.current === 'lay' && nextPose !== 'lay' && nextPose !== 'sit') {
      runMotionRef.current.phase = 'idle';
      setRunFacing(0);
      setPose('sit');
      setAction('sitBack');
      setActionTick((n) => n + 1);
      wakeTimerRef.current = window.setTimeout(() => {
        triggerMocapPose(nextPose, nextAction, durationMs, customText);
      }, 680);
      return;
    }

    const m = runMotionRef.current;

    if (nextPose === 'run') {
      m.phase = 'patrol';
      m.dir = m.x <= -180 ? 1 : -1;
      setRunFacing(m.dir);
      setPose('run');
      setAction('run');
      setActionTick((n) => n + 1);
      showBubble(customText || pack.quips.run, Math.min(3400, durationMs));
      resetTimerRef.current = window.setTimeout(() => {
        // Stop naturally right where she is and sit down cleanly!
        runMotionRef.current.phase = 'idle';
        setRunFacing(0);
        setPose('sit');
        setAction('idle');
      }, durationMs);
      return;
    }

    // Perform any pose right where Xiaokui currently stands along the command bar!
    m.phase = 'idle';
    setRunFacing(0);
    setPose(nextPose);
    setAction(nextAction);
    setActionTick((n) => n + 1);
    showBubble(customText || pack.quips[nextAction], Math.min(3400, durationMs));
    if (nextPose !== 'sit') {
      resetTimerRef.current = window.setTimeout(() => {
        setPose('sit');
        setAction('idle');
      }, durationMs);
    } else {
      resetTimerRef.current = window.setTimeout(() => setAction('idle'), durationMs);
    }
  };

  const handleZoneInteract = (zone: XiaokuiHitZone, kind: 'click' | 'dblclick' | 'rub') => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    if (wakeTimerRef.current) window.clearTimeout(wakeTimerRef.current);

    // While lying down, ANY click/tap wakes her up gently into seated posture first instead of jumping straight up!
    if (pose === 'lay') {
      if (kind === 'rub') {
        sfx.foleyHeadpat();
        triggerMocapPose('lay', 'lay', 7500);
        return;
      }
      sfx.tick(680, 0.024);
      const wakeMsg =
        lang === 'zh'
          ? '唔…醒来啦，先乖乖坐起来伸个懒腰～'
          : lang === 'ja'
            ? 'うーん…起きたよ、まずはちょこんと座るね～'
            : lang === 'fr'
              ? 'Mmm~ réveillée ! Je me rassieds tranquillement d’abord~'
              : 'Mmm~ awake now! Sitting up first~';
      triggerMocapPose('sit', 'sitBack', 2400, wakeMsg);
      return;
    }

    if (kind === 'dblclick') {
      sfx.foleyTwirl();
      triggerMocapPose('excited', 'excited', 6400);
      return;
    }

    if (kind === 'rub') {
      sfx.foleyHeadpat();
      triggerMocapPose('lay', 'lay', 7500);
      return;
    }

    if (zone === 'head') {
      sfx.foleyHeadpat();
      if (pose === 'sit' && action === 'headpat') {
        triggerMocapPose('lay', 'lay', 7500);
      } else {
        triggerMocapPose('sit', 'headpat', 2600);
      }
      return;
    }

    if (zone === 'feet') {
      sfx.foleyTickle();
      triggerMocapPose('jump', 'jump', 4200);
      return;
    }

    // Body zone: if already performing a non-sit mocap, sit back cleanly; otherwise cycle through all real Mixamo clips!
    if (pose !== 'sit') {
      sfx.tick(720, 0.024);
      triggerMocapPose('sit', 'sitBack', 2200);
      return;
    }

    const step = bodyCycleRef.current % 5;
    bodyCycleRef.current += 1;

    if (step === 0) {
      sfx.foleyWave();
      triggerMocapPose('excited', 'excited', 6000, TIME_GREETINGS[lang][getTimePeriod()]);
    } else if (step === 1) {
      sfx.tick(880, 0.026);
      triggerMocapPose('talk', 'talkCall', 7800);
    } else if (step === 2) {
      sfx.foleyTickle();
      triggerMocapPose('jump', 'jump', 4200);
    } else if (step === 3) {
      sfx.tick(820, 0.024);
      triggerMocapPose('run', 'run', 5200);
    } else {
      sfx.foleyHeadpat();
      triggerMocapPose('lay', 'lay', 7200);
    }
  };

  // Remote geek-shell control listener (`pat` / `wave` / `twirl` / `tickle` / `run` / `jump` / `lay` / `excited` / `talk` / `sit`)
  const interactRef = useRef(handleZoneInteract);
  interactRef.current = handleZoneInteract;
  const poseTriggerRef = useRef(triggerMocapPose);
  poseTriggerRef.current = triggerMocapPose;

  useEffect(() => {
    const onMascotCmd = (e: Event) => {
      const cmd = (e as CustomEvent<string>).detail;
      if (cmd === 'pat') interactRef.current('head', 'click');
      else if (cmd === 'wave' || cmd === 'excited' || cmd === 'twirl') {
        sfx.foleyTwirl();
        poseTriggerRef.current('excited', 'excited', 6400);
      } else if (cmd === 'tickle' || cmd === 'jump') {
        sfx.foleyTickle();
        poseTriggerRef.current('jump', 'jump', 4400);
      } else if (cmd === 'run') {
        sfx.tick(820, 0.024);
        poseTriggerRef.current('run', 'run', 5400);
      } else if (cmd === 'lay') {
        sfx.foleyHeadpat();
        poseTriggerRef.current('lay', 'lay', 7500);
      } else if (cmd === 'talk') {
        sfx.tick(880, 0.026);
        poseTriggerRef.current('talk', 'talkCall', 7800);
      } else if (cmd === 'sit') {
        sfx.tick(700, 0.02);
        poseTriggerRef.current('sit', 'sitBack', 2200);
      }
    };
    window.addEventListener('kui:mascot-cmd', onMascotCmd);
    return () => window.removeEventListener('kui:mascot-cmd', onMascotCmd);
  }, []);

  const attentive = isFocused || isTyping;
  const w = isMobile ? 120 : 148;
  const h = isMobile ? 154 : 196;

  // Seated pose rests hips flush on bar rim; laying pose lounges right along top edge; standing/running/jumping stand on top edge
  const offsetClass =
    pose === 'sit'
      ? 'bottom-[calc(100%-62px)] right-[38px] sm:bottom-[calc(100%-78px)] sm:right-[42px]'
      : pose === 'lay'
        ? 'bottom-[calc(100%-44px)] right-[34px] sm:bottom-[calc(100%-56px)] sm:right-[38px]'
        : 'bottom-[calc(100%-18px)] right-[38px] sm:bottom-[calc(100%-22px)] sm:right-[42px]';

  const cursorLabel = hoverZone ? pack.cursorLabels[hoverZone] : pack.cursorLabels.body;

  return (
    <div
      ref={runnerWrapRef}
      className={`pointer-events-none absolute z-20 will-change-transform transition-[bottom,right] duration-500 ease-out ${offsetClass}`}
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
            facingDir={runFacing}
            onZoneInteract={handleZoneInteract}
            onHoverZone={setHoverZone}
          />
        </Suspense>
      </div>
    </div>
  );
};
