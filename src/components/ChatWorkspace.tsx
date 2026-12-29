import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUp, ArrowUpRight, Check, Mic, Square, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { ArticleItem, ChatTurn, LangCode, PageRoute } from '../types/kui';
import { GenerativeBlocks } from './GenerativeBlocks';

interface ChatWorkspaceProps {
  turns: ChatTurn[];
  articles: ArticleItem[];
  lang: LangCode;
  listening: boolean;
  interimText: string;
  speakingTurnId: string | null;
  onAsk: (prompt: string) => void;
  onReset: () => void;
  onNavigate: (route: PageRoute) => void;
  onPreviewUrl: (title: string, url: string) => void;
  onToggleMic: () => void;
  onSpeakTurn: (turnId: string, text: string) => void;
  onStopSpeaking: () => void;
}

function renderInline(text: string): React.ReactNode {
  // Parse [label](https://...), **bold**, and `inline code` cleanly
  const parts = text.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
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

const StreamingTokens: React.FC<{ tokens: string[]; isStreaming: boolean }> = ({
  tokens,
  isStreaming,
}) => {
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
    const { lang, lines } = codeBuf;
    blocks.push(
      <div
        key={`code-${keyBase}`}
        className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]"
      >
        {lang && (
          <div className="font-mono-ui border-b border-[var(--border)] bg-[var(--surface-solid)] px-3 py-1 text-[10px] uppercase tracking-wider text-[var(--text-3)]">
            {lang}
          </div>
        )}
        <pre className="font-mono-ui overflow-x-auto p-3 text-[11.5px] leading-[1.6] text-[var(--text)] sm:text-xs">
          <code>{lines.join('\n')}</code>
        </pre>
      </div>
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
  listening,
  interimText,
  speakingTurnId,
  onAsk,
  onReset,
  onNavigate,
  onPreviewUrl,
  onToggleMic,
  onSpeakTurn,
  onStopSpeaking,
}) => {
  const t = TRANSLATIONS[lang];
  const [followUp, setFollowUp] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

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
          KUI AGENT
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
              {turn.toolName &&
                (turn.toolStatus === 'running' ? (
                  <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 sm:gap-2 sm:px-3.5 sm:py-1.5">
                    <span className="font-mono-ui text-[10px] text-[var(--text-2)] sm:text-[10.5px]">
                      Prompt
                    </span>
                    <span className="kui-rag-beam relative h-[2px] w-5 overflow-hidden rounded-full bg-[var(--border)] sm:w-7" />
                    <span className="font-mono-ui text-[10px] font-medium text-[var(--text)] sm:text-[10.5px]">
                      KB
                    </span>
                    <span className="kui-rag-beam relative h-[2px] w-5 overflow-hidden rounded-full bg-[var(--border)] sm:w-7" />
                    <span className="font-mono-ui ai-shimmer max-w-[160px] truncate text-[10px] sm:max-w-none sm:text-[10.5px]">
                      {turn.toolName}
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 sm:gap-2 sm:px-3">
                    <Check className="h-3 w-3 shrink-0 text-[var(--text-2)]" />
                    <span className="font-mono-ui truncate text-[10px] text-[var(--text-2)] sm:text-[11px]">
                      {turn.toolName}
                    </span>
                    {turn.toolMs ? (
                      <span className="font-mono-ui shrink-0 text-[9.5px] text-[var(--text-3)] sm:text-[10px]">
                        {turn.toolMs}ms
                      </span>
                    ) : null}
                  </div>
                ))}

              {/* Subtle frosted bubble on mobile for crisp readability over LIFE canvas; open editorial prose on desktop */}
              <div className="rounded-2xl rounded-tl-md border border-[var(--border)] bg-[var(--surface)]/92 px-3.5 py-3 shadow-xs backdrop-blur-md sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
                {turn.tokens.length === 0 && turn.isStreaming ? (
                  <span className="ai-shimmer text-[13.5px] sm:text-sm">{t.chat.thinking}</span>
                ) : (
                  <StreamingTokens tokens={turn.tokens} isStreaming={turn.isStreaming} />
                )}

                {!turn.isStreaming && turn.tokens.length > 0 && (
                  <div className="mt-2 flex items-center justify-end sm:justify-start">
                    {speakingTurnId === turn.id ? (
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
                        onClick={() => onSpeakTurn(turn.id, turn.tokens.join(''))}
                        className="font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-solid)]/80 px-2.5 py-0.5 text-[10.5px] text-[var(--text-3)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{t.voice.readAloud}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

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

      {/* Bottom Sticky Follow-Up Bar (clears mobile Dock cleanly, 16px input prevents iOS Safari zoom) */}
      <div className="shrink-0 pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-1.5 sm:pb-5 sm:pt-2">
        <form
          onSubmit={submit}
          className="kui-panel flex items-center gap-1.5 rounded-2xl p-1.5 focus-within:border-[var(--border-strong)] sm:gap-2 sm:p-2"
        >
          <input
            type="text"
            value={listening && interimText ? interimText : followUp}
            onChange={(e) => setFollowUp(e.target.value)}
            placeholder={listening ? t.voice.micListening : t.chat.placeholder}
            className="w-full bg-transparent px-3 py-1.5 text-[16px] text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none sm:py-2 sm:text-sm"
          />
          <button
            type="button"
            onClick={onToggleMic}
            title={listening ? t.voice.micStop : t.voice.micStart}
            aria-label={listening ? t.voice.micStop : t.voice.micStart}
            className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition ${
              listening
                ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'border-[var(--border)] bg-[var(--surface-solid)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
            }`}
          >
            {listening && (
              <span className="absolute inset-0 animate-ping rounded-xl border border-[var(--invert-bg)] opacity-45" />
            )}
            {listening ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="submit"
            disabled={!followUp.trim()}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--invert-bg)] text-[var(--invert-text)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </motion.div>
  );
};
