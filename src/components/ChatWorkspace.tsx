import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUp, ArrowUpRight, Check, Copy, Square, Volume2 } from 'lucide-react';
import { LAB_FEATURES } from '../config/labFeatures';
import { TRANSLATIONS } from '../i18n/translations';
import type { ArticleItem, ChatTurn, LangCode, PageRoute, ThemeMode, VoiceMood } from '../types/kui';
import { hapticTick } from '../utils/haptics';
import { sfx } from '../utils/sfx';
import { GenerativeBlocks } from './GenerativeBlocks';
import { AgentPipelineCard } from './ui/AgentPipelineCard';
import type { Xiaokui3DAction, Xiaokui3DPose, XiaokuiHitZone } from './ui/Xiaokui3DModel';

const Xiaokui3DModel = lazy(() =>
  import('./ui/Xiaokui3DModel').then((m) => ({ default: m.Xiaokui3DModel }))
);

interface ChatWorkspaceProps {
  turns: ChatTurn[];
  articles: ArticleItem[];
  lang: LangCode;
  theme: ThemeMode;
  speakingTurnId: string | null;
  onAsk: (prompt: string) => void;
  onReset: () => void;
  onNavigate: (route: PageRoute) => void;
  onPreviewUrl: (title: string, url: string) => void;
  enableReadAloud?: boolean;
  onSpeakTurn: (turnId: string, text: string, mood?: VoiceMood) => void;
  onStopSpeaking: () => void;
}

function renderInline(text: string): React.ReactNode {
  // Parse [label](https://...), dummy [label](#), **bold**, and `inline code` cleanly
  const parts = text.split(/(\[[^\]]+\]\((?:https?:\/\/[^)]+|#)\)|\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    const dummyMatch = part.match(/^\[([^\]]+)\]\(#\)$/);
    if (dummyMatch) {
      return (
        <strong key={i} className="font-semibold text-[var(--text)]">
          {dummyMatch[1]}
        </strong>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-[3px] transition hover:decoration-[var(--text)]"
        >
          {linkMatch[1]}
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="font-mono-ui mx-0.5 break-all rounded-md border border-[var(--border)] bg-[var(--surface-solid)] px-1.5 py-0.5 text-[11.5px] text-[var(--text)] sm:text-[12.5px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

const COPY_LABELS: Record<LangCode, { copy: string; copied: string }> = {
  zh: { copy: '复制', copied: '已复制' },
  en: { copy: 'Copy', copied: 'Copied' },
  ja: { copy: 'コピー', copied: '完了' },
  fr: { copy: 'Copier', copied: 'Copié' },
};

const ChatCodeBlock: React.FC<{ langTag: string; code: string; uiLang: LangCode }> = ({
  langTag,
  code,
  uiLang,
}) => {
  const [copied, setCopied] = useState(false);
  const labels = COPY_LABELS[uiLang];

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    sfx.tick(780, 0.022);
    hapticTick(8);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="group/code overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
      <div className="font-mono-ui flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-solid)] px-3 py-1 text-[10px] tracking-wider text-[var(--text-3)]">
        <span className="uppercase">{langTag || 'CODE'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[var(--text-2)] transition hover:text-[var(--text)] active:scale-95"
        >
          {copied ? <Check className="h-3 w-3 text-amber-400" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? labels.copied : labels.copy}</span>
        </button>
      </div>
      <pre className="font-mono-ui overflow-x-auto p-3 text-[11.5px] leading-[1.6] text-[var(--text)] sm:text-xs">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const StreamingTokens: React.FC<{
  tokens: string[];
  isStreaming: boolean;
  uiLang: LangCode;
}> = ({ tokens, isStreaming, uiLang }) => {
  const full = tokens.join('');
  const rawLines = full.split(/\r?\n/);

  const blocks: React.ReactNode[] = [];
  let listBuf: { ordered: boolean; items: string[] } | null = null;
  let codeBuf: { lang: string; lines: string[] } | null = null;

  const flushList = (keyBase: number) => {
    if (!listBuf) return;
    const { ordered, items } = listBuf;
    blocks.push(
      <ul key={`list-${keyBase}`} className="space-y-1.5 pl-0.5 sm:space-y-2 sm:pl-1">
        {items.map((item, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2 text-[13.5px] leading-[1.7] sm:gap-2.5 sm:text-[14.5px] sm:leading-relaxed"
          >
            <span className="font-mono-ui mt-[4px] shrink-0 text-[10.5px] text-[var(--text-3)] sm:mt-[3px] sm:text-[11px]">
              {ordered ? `${String(idx + 1).padStart(2, '0')}` : '·'}
            </span>
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-[var(--text-2)]">
              {renderInline(item)}
            </span>
          </li>
        ))}
      </ul>
    );
    listBuf = null;
  };

  const flushCode = (keyBase: number) => {
    if (!codeBuf) return;
    const { lang: codeLang, lines } = codeBuf;
    blocks.push(
      <ChatCodeBlock
        key={`code-${keyBase}`}
        langTag={codeLang}
        code={lines.join('\n')}
        uiLang={uiLang}
      />
    );
    codeBuf = null;
  };

  rawLines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (codeBuf) {
        flushCode(idx);
      } else {
        flushList(idx);
        codeBuf = { lang: trimmed.slice(3).trim(), lines: [] };
      }
      return;
    }

    if (codeBuf) {
      codeBuf.lines.push(rawLine);
      return;
    }

    if (!trimmed) {
      flushList(idx);
      return;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      flushList(idx);
      blocks.push(<hr key={`hr-${idx}`} className="my-1 border-[var(--border)]" />);
      return;
    }

    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    const olMatch = trimmed.match(/^\d+[.)、]\s*(.+)$/);

    if (ulMatch) {
      if (!listBuf || listBuf.ordered) {
        flushList(idx);
        listBuf = { ordered: false, items: [] };
      }
      listBuf.items.push(ulMatch[1]);
      return;
    }

    if (olMatch) {
      if (!listBuf || !listBuf.ordered) {
        flushList(idx);
        listBuf = { ordered: true, items: [] };
      }
      listBuf.items.push(olMatch[1]);
      return;
    }

    flushList(idx);

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="pt-1 text-[13.5px] font-semibold tracking-tight text-[var(--text)] sm:text-[15px]"
        >
          {renderInline(headingMatch[1])}
        </h4>
      );
      return;
    }

    const quoteMatch = trimmed.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      blocks.push(
        <blockquote
          key={`q-${idx}`}
          className="border-l-2 border-[var(--border-strong)] pl-3 text-[13px] leading-[1.68] text-[var(--text-2)] sm:text-[13.5px]"
        >
          {renderInline(quoteMatch[1])}
        </blockquote>
      );
      return;
    }

    blocks.push(
      <p
        key={`p-${idx}`}
        className="break-words [overflow-wrap:anywhere] text-[14px] leading-[1.72] tracking-[0.005em] text-[var(--text-2)] sm:text-[15px] sm:leading-relaxed"
      >
        {renderInline(trimmed)}
      </p>
    );
  });

  flushList(rawLines.length);
  flushCode(rawLines.length + 1);

  return (
    <div className="space-y-2 sm:space-y-2.5">
      {blocks}
      {isStreaming && (
        <span className="kui-caret inline-block h-[14px] w-[2px] translate-y-[2px] bg-[var(--text)] align-baseline" />
      )}
    </div>
  );
};

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  turns,
  articles,
  lang,
  theme,
  speakingTurnId,
  onAsk,
  onReset,
  onNavigate,
  onPreviewUrl,
  enableReadAloud = false,
  onSpeakTurn,
  onStopSpeaking,
}) => {
  const t = TRANSLATIONS[lang];
  const [followUp, setFollowUp] = useState('');
  const [chatPose, setChatPose] = useState<Xiaokui3DPose>('sit');
  const [chatAction, setChatAction] = useState<Xiaokui3DAction>('idle');
  const [chatActionTick, setChatActionTick] = useState(0);
  const [chatRunFacing, setChatRunFacing] = useState<-1 | 0 | 1>(0);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const chatPoseTimerRef = useRef<number | null>(null);
  const chatWakeTimerRef = useRef<number | null>(null);
  const chatRunnerWrapRef = useRef<HTMLDivElement | null>(null);
  const chatPoseRef = useRef<Xiaokui3DPose>(chatPose);
  chatPoseRef.current = chatPose;
  const chatRunMotionRef = useRef<{
    phase: 'idle' | 'patrol' | 'chase' | 'returning';
    x: number;
    targetX: number;
    dir: -1 | 1;
    lastCursorInsideAt: number;
    afterReturn: 'sit' | 'excited';
  }>({
    phase: 'idle',
    x: 0,
    targetX: 0,
    dir: -1,
    lastCursorInsideAt: 0,
    afterReturn: 'sit',
  });
  const copyLabels = COPY_LABELS[lang];

  const handleCopyTurn = (turnId: string, text: string) => {
    navigator.clipboard?.writeText(text.trim()).catch(() => {});
    sfx.tick(760, 0.022);
    hapticTick(8);
    setCopiedTurnId(turnId);
    window.setTimeout(() => {
      setCopiedTurnId((cur) => (cur === turnId ? null : cur));
    }, 1600);
  };
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevStreamingRef = useRef(false);

  const isAnyStreaming = turns.some((tr) => tr.isStreaming);
  const latestTokensCount = turns[turns.length - 1]?.tokens.length ?? 0;

  useEffect(() => {
    return () => {
      if (chatPoseTimerRef.current) window.clearTimeout(chatPoseTimerRef.current);
      if (chatWakeTimerRef.current) window.clearTimeout(chatWakeTimerRef.current);
    };
  }, []);

  // Cursor-chase sensor along the Chat follow-up bar when idle
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const wrap = chatRunnerWrapRef.current;
      const parent = wrap?.parentElement;
      if (!wrap || !parent) return;

      const m = chatRunMotionRef.current;
      if (m.phase === 'patrol') return;
      if (chatPoseRef.current !== 'sit' && chatPoseRef.current !== 'run') return;

      const rect = parent.getBoundingClientRect();
      const insideX = e.clientX >= rect.left - 24 && e.clientX <= rect.right + 24;
      const insideY = e.clientY >= rect.top - 105 && e.clientY <= rect.bottom + 36;
      if (!insideX || !insideY) return;

      m.lastCursorInsideAt = performance.now();
      const homeCenterX = rect.right - 48 - 55; // right-12 (48px) + half of 110px canvas
      const minX = -Math.max(220, Math.min(460, rect.width - 130));
      const desiredX = Math.max(minX, Math.min(14, e.clientX - homeCenterX));
      m.targetX = desiredX;

      const delta = desiredX - m.x;
      if (Math.abs(delta) > 52) {
        const nextDir: -1 | 1 = delta < 0 ? -1 : 1;
        if (m.phase !== 'chase' || m.dir !== nextDir) {
          m.phase = 'chase';
          m.dir = nextDir;
          setChatRunFacing(nextDir);
        }
        if (chatPoseRef.current !== 'run') {
          setChatPose('run');
          setChatAction('run');
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // Real physical running loop across the Chat follow-up bar (patrol + cursor chase + run-back home!)
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const m = chatRunMotionRef.current;
      const wrap = chatRunnerWrapRef.current;

      if (m.phase === 'idle') {
        return;
      }

      const maxLeft = -420;
      const speed = m.phase === 'returning' ? 195 : m.phase === 'chase' ? 190 : 155;

      if (m.phase === 'chase') {
        const diff = m.targetX - m.x;
        if (Math.abs(diff) <= 14) {
          m.phase = 'idle';
          setChatRunFacing(0);
          if (chatPoseRef.current !== 'sit') {
            setChatPose('sit');
            setChatAction('idle');
          }
        } else {
          const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
          const nextDir: -1 | 1 = diff < 0 ? -1 : 1;
          if (m.dir !== nextDir) {
            m.dir = nextDir;
            setChatRunFacing(nextDir);
          }
          m.x += step;
        }
      } else if (m.phase === 'patrol') {
        m.x += m.dir * speed * dt;
        if (m.x <= maxLeft) {
          m.x = maxLeft;
          m.dir = 1;
          setChatRunFacing(1);
        } else if (m.x >= 0) {
          m.x = 0;
          m.dir = -1;
          setChatRunFacing(-1);
        }
      } else if (m.phase === 'returning') {
        m.dir = m.x < 0 ? 1 : -1;
        m.x = m.x < 0 ? Math.min(0, m.x + speed * dt) : Math.max(0, m.x - speed * dt);
        if (Math.abs(m.x) <= 0.5) {
          m.x = 0;
          m.phase = 'idle';
          setChatRunFacing(0);
          if (wrap) wrap.style.transform = 'translate3d(0px, 0px, 0px)';

          if (m.afterReturn === 'excited') {
            setChatPose('excited');
            setChatAction('excited');
            setChatActionTick((n) => n + 1);
            if (chatPoseTimerRef.current) window.clearTimeout(chatPoseTimerRef.current);
            chatPoseTimerRef.current = window.setTimeout(() => {
              setChatPose('sit');
              setChatAction('idle');
            }, 3400);
          } else {
            setChatPose('sit');
            setChatAction('idle');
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
  }, []);

  // State-synced real Mixamo mocap: if lying down, sits up smoothly first before sprinting!
  useEffect(() => {
    const m = chatRunMotionRef.current;
    if (chatWakeTimerRef.current) window.clearTimeout(chatWakeTimerRef.current);

    if (isAnyStreaming) {
      if (chatPoseTimerRef.current) window.clearTimeout(chatPoseTimerRef.current);
      const startRun = () => {
        m.phase = 'patrol';
        m.dir = m.x <= -220 ? 1 : -1;
        setChatRunFacing(m.dir);
        setChatPose('run');
        setChatAction('run');
      };
      if (chatPoseRef.current === 'lay') {
        m.phase = 'idle';
        setChatRunFacing(0);
        setChatPose('sit');
        setChatAction('sitBack');
        chatWakeTimerRef.current = window.setTimeout(startRun, 620);
      } else {
        startRun();
      }
    } else if (prevStreamingRef.current && latestTokensCount > 0) {
      // Stop right where she is along the bar and cheer with Excited, then sit cleanly in place!
      m.phase = 'idle';
      setChatRunFacing(0);
      setChatPose('excited');
      setChatAction('excited');
      setChatActionTick((n) => n + 1);
      if (chatPoseTimerRef.current) window.clearTimeout(chatPoseTimerRef.current);
      chatPoseTimerRef.current = window.setTimeout(() => {
        setChatPose('sit');
        setChatAction('idle');
      }, 3400);
    }
    prevStreamingRef.current = isAnyStreaming;
  }, [isAnyStreaming, latestTokensCount]);

  const handleChatMascotInteract = (zone: XiaokuiHitZone, kind: 'click' | 'dblclick' | 'rub') => {
    if (chatPoseTimerRef.current) window.clearTimeout(chatPoseTimerRef.current);
    if (chatWakeTimerRef.current) window.clearTimeout(chatWakeTimerRef.current);
    chatRunMotionRef.current.phase = 'idle';
    setChatRunFacing(0);

    // While lying down, tapping always sits her up gently first instead of snapping straight to standing!
    if (chatPose === 'lay' && kind !== 'rub') {
      sfx.tick(680, 0.022);
      setChatPose('sit');
      setChatAction('sitBack');
      setChatActionTick((n) => n + 1);
      return;
    }

    const scheduleSit = (ms: number) => {
      chatPoseTimerRef.current = window.setTimeout(() => {
        setChatPose('sit');
        setChatAction('idle');
      }, ms);
    };

    if (kind === 'dblclick') {
      sfx.foleyTwirl();
      setChatPose('excited');
      setChatAction('excited');
      scheduleSit(5200);
    } else if (kind === 'rub') {
      sfx.foleyHeadpat();
      setChatPose('lay');
      setChatAction('lay');
      scheduleSit(6500);
    } else if (zone === 'head') {
      sfx.foleyHeadpat();
      setChatPose('sit');
      setChatAction('headpat');
    } else if (zone === 'feet') {
      sfx.foleyTickle();
      setChatPose('jump');
      setChatAction('jump');
      scheduleSit(3800);
    } else if (chatPose !== 'sit') {
      sfx.tick(700, 0.02);
      setChatPose('sit');
      setChatAction('idle');
    } else {
      sfx.foleyWave();
      setChatPose('excited');
      setChatAction('excited');
      scheduleSit(4500);
    }
    setChatActionTick((n) => n + 1);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUp.trim()) return;
    onAsk(followUp.trim());
    setFollowUp('');
  };

  return (
    <motion.div
      key="chat-workspace"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="mx-auto flex h-full w-full max-w-4xl flex-col px-3.5 sm:px-6 md:h-[calc(100vh-124px)] md:px-8"
    >
      {/* Minimal Header */}
      <div className="flex shrink-0 items-center justify-between py-2.5 sm:py-3.5">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.chat.back}
        </button>
        <span className="font-mono-ui text-[10.5px] tracking-wider text-[var(--text-3)] sm:text-[11px]">
          {lang === 'zh' || lang === 'ja' ? '小葵 · KUI AGENT' : 'KUI-CHAN · AGENT'}
        </span>
      </div>

      {/* Scrollable Multi-Turn Conversation */}
      <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto pb-6 sm:space-y-8 sm:pb-8 sm:pr-1">
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-3 sm:space-y-4">
            {/* User Prompt */}
            <div className="flex justify-end">
              <div className="max-w-[86%] break-words [overflow-wrap:anywhere] rounded-2xl rounded-br-md bg-[var(--invert-bg)] px-3.5 py-2 text-[13.5px] leading-relaxed text-[var(--invert-text)] sm:max-w-[78%] sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm">
                {turn.prompt}
              </div>
            </div>

            {/* AI Turn */}
            <div className="space-y-2.5">
              {(turn.stages || turn.toolName) && (
                <AgentPipelineCard
                  stages={turn.stages}
                  toolName={turn.toolName}
                  toolMs={turn.toolMs}
                  totalMs={turn.totalMs}
                  isStreaming={turn.isStreaming}
                  hasTokens={turn.tokens.length > 0}
                  lang={lang}
                />
              )}

              {/* Subtle frosted bubble on mobile for crisp readability over LIFE canvas; open editorial prose on desktop */}
              {(turn.tokens.length > 0 || !(turn.stages || turn.toolName)) && (
                <div className="group/turn rounded-2xl rounded-tl-md border border-[var(--border)] bg-[var(--surface)]/92 px-3.5 py-3 shadow-xs backdrop-blur-md sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
                  {turn.tokens.length === 0 && turn.isStreaming ? (
                    <span className="ai-shimmer text-[13.5px] sm:text-sm">{t.chat.thinking}</span>
                  ) : (
                    <StreamingTokens
                      tokens={turn.tokens}
                      isStreaming={turn.isStreaming}
                      uiLang={lang}
                    />
                  )}

                  {!turn.isStreaming && turn.tokens.length > 0 && (
                    <div className="mt-2 flex items-center justify-end gap-1.5 sm:justify-start">
                      <button
                        type="button"
                        onClick={() => handleCopyTurn(turn.id, turn.tokens.join(''))}
                        className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-solid)]/80 px-2.5 py-0.5 text-[10px] text-[var(--text-3)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] active:scale-95 ${
                          copiedTurnId === turn.id
                            ? 'opacity-100'
                            : 'opacity-80 sm:opacity-0 sm:group-hover/turn:opacity-100'
                        }`}
                      >
                        {copiedTurnId === turn.id ? (
                          <Check className="h-2.5 w-2.5 text-amber-400" />
                        ) : (
                          <Copy className="h-2.5 w-2.5" />
                        )}
                        <span>
                          {copiedTurnId === turn.id ? copyLabels.copied : copyLabels.copy}
                        </span>
                      </button>

                      {enableReadAloud && (
                        speakingTurnId === turn.id ? (
                          <button
                            type="button"
                            onClick={onStopSpeaking}
                            className="font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--invert-bg)] bg-[var(--invert-bg)] px-2.5 py-0.5 text-[10.5px] text-[var(--invert-text)] transition hover:opacity-90"
                          >
                            <Square className="h-2.5 w-2.5 fill-current" />
                            <span>{t.voice.stopReading}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSpeakTurn(turn.id, turn.tokens.join(''), turn.mood)}
                            className="font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-solid)]/80 px-2.5 py-0.5 text-[10.5px] text-[var(--text-3)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                          >
                            <Volume2 className="h-3 w-3" />
                            <span>{t.voice.readAloud}</span>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}

              {turn.component && (
                <GenerativeBlocks
                  component={turn.component}
                  payload={turn.payload}
                  articles={articles}
                  lang={lang}
                  onPreviewUrl={onPreviewUrl}
                />
              )}

              {/* Suggested In-Site Route Guides & Follow-Up Chips (smooth horizontal rail on mobile, wrap on desktop) */}
              {!turn.isStreaming &&
                ((turn.routeGuides && turn.routeGuides.length > 0) ||
                  (turn.followUps && turn.followUps.length > 0)) && (
                  <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pt-1.5 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 sm:pt-2">
                    {turn.routeGuides?.map((g) => (
                      <button
                        key={`${g.route}-${g.label}`}
                        type="button"
                        onClick={() => onNavigate(g.route)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--invert-bg)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--invert-text)] transition hover:opacity-90 sm:py-1 sm:text-xs"
                      >
                        <span>{g.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    ))}

                    {turn.followUps?.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onAsk(q)}
                        className="shrink-0 cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11.5px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] sm:py-1 sm:text-xs"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Sticky Follow-Up Bar with Perched State-Synced 3D Xiaokui Companion */}
      <div className="shrink-0 pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-1.5 sm:pb-5 sm:pt-2">
        <div className="relative mx-auto w-full max-w-2xl">
          {LAB_FEATURES.XIAOKUI_MASCOT && (
            <div
              ref={chatRunnerWrapRef}
              className={`pointer-events-none absolute right-12 z-20 hidden will-change-transform transition-[bottom] duration-500 ease-out sm:block ${
                chatPose === 'sit'
                  ? 'bottom-[calc(100%-58px)]'
                  : chatPose === 'lay'
                    ? 'bottom-[calc(100%-40px)]'
                    : 'bottom-[calc(100%-16px)]'
              }`}
              data-cursor={
                isAnyStreaming
                  ? 'AI · RUNNING'
                  : lang === 'zh'
                    ? '3D · 互动'
                    : lang === 'ja'
                      ? '3D · タッチ'
                      : '3D · PLAY'
              }
            >
              <div className="pointer-events-auto">
                <Suspense fallback={<div className="h-[144px] w-[110px]" aria-hidden="true" />}>
                  <Xiaokui3DModel
                    pose={chatPose}
                    action={chatAction}
                    actionTick={chatActionTick}
                    typingPulse={followUp.length + Math.floor(latestTokensCount / 6)}
                    theme={theme}
                    width={110}
                    height={144}
                    attentive={isAnyStreaming || followUp.trim().length > 0}
                    facingDir={chatRunFacing}
                    onZoneInteract={handleChatMascotInteract}
                  />
                </Suspense>
              </div>
            </div>
          )}

          <form
            onSubmit={submit}
            className={`kui-panel flex w-full items-center gap-1.5 rounded-2xl p-1.5 transition-shadow focus-within:border-[var(--border-strong)] sm:gap-2 sm:p-2 ${
              isAnyStreaming ? 'kui-stream-pulse' : ''
            }`}
          >
            <input
              type="text"
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder={t.chat.placeholder}
              className="w-full bg-transparent px-3 py-1.5 text-[16px] text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none sm:py-2 sm:text-sm"
            />
            <button
              type="submit"
              disabled={!followUp.trim()}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--invert-bg)] text-[var(--invert-text)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </motion.div>
  );
};
