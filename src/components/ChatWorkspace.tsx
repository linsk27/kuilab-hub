import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUp, ArrowUpRight, Check } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { ArticleItem, ChatTurn, LangCode, PageRoute } from '../types/kui';
import { GenerativeBlocks } from './GenerativeBlocks';

interface ChatWorkspaceProps {
  turns: ChatTurn[];
  articles: ArticleItem[];
  lang: LangCode;
  onAsk: (prompt: string) => void;
  onReset: () => void;
  onNavigate: (route: PageRoute) => void;
  onPreviewUrl: (title: string, url: string) => void;
}

function renderInline(text: string): React.ReactNode {
  // Parse **bold** and `inline code` cleanly
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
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
          className="font-mono-ui mx-0.5 rounded-md border border-[var(--border)] bg-[var(--surface-solid)] px-1.5 py-0.5 text-[12.5px] text-[var(--text)]"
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

  // Group consecutive list items & paragraphs into clean visual blocks
  const blocks: React.ReactNode[] = [];
  let listBuf: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyBase: number) => {
    if (!listBuf) return;
    const { ordered, items } = listBuf;
    blocks.push(
      <ul key={`list-${keyBase}`} className="space-y-2 pl-1">
        {items.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-[14.5px] leading-relaxed">
            <span className="font-mono-ui mt-[3px] shrink-0 text-[11px] text-[var(--text-3)]">
              {ordered ? `${String(idx + 1).padStart(2, '0')}` : '—'}
            </span>
            <span className="min-w-0 flex-1 text-[var(--text-2)]">{renderInline(item)}</span>
          </li>
        ))}
      </ul>
    );
    listBuf = null;
  };

  rawLines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    const olMatch = line.match(/^\d+[.)、]\s*(.+)$/);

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

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="pt-1 text-sm font-semibold tracking-tight text-[var(--text)]"
        >
          {renderInline(headingMatch[1])}
        </h4>
      );
      return;
    }

    const quoteMatch = line.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      blocks.push(
        <blockquote
          key={`q-${idx}`}
          className="border-l-2 border-[var(--border-strong)] pl-3 text-[13.5px] text-[var(--text-2)]"
        >
          {renderInline(quoteMatch[1])}
        </blockquote>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-[15px] leading-relaxed text-[var(--text-2)]">
        {renderInline(line)}
      </p>
    );
  });

  flushList(rawLines.length);

  return (
    <div className="space-y-2.5">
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
  onAsk,
  onReset,
  onNavigate,
  onPreviewUrl,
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
      className="mx-auto flex h-[calc(100dvh-116px)] w-full max-w-4xl flex-col px-4 sm:h-[calc(100vh-124px)] sm:px-8"
    >
      {/* Minimal Header */}
      <div className="flex items-center justify-between py-3.5">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.chat.back}
        </button>
        <span className="font-mono-ui text-[11px] text-[var(--text-3)]">
          KUI AGENT
        </span>
      </div>

      {/* Scrollable Multi-Turn Conversation */}
      <div className="flex-1 space-y-8 overflow-y-auto pb-8 pr-1">
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-4">
            {/* User Prompt */}
            <div className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl bg-[var(--invert-bg)] px-4 py-2.5 text-sm text-[var(--invert-text)]">
                {turn.prompt}
              </div>
            </div>

            {/* AI Turn */}
            <div className="space-y-2.5">
              {turn.toolName && (
                turn.toolStatus === 'running' ? (
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-1.5">
                    <span className="font-mono-ui text-[10.5px] text-[var(--text-2)]">Prompt</span>
                    <span className="kui-rag-beam relative h-[2px] w-7 overflow-hidden rounded-full bg-[var(--border)]" />
                    <span className="font-mono-ui text-[10.5px] font-medium text-[var(--text)]">
                      RSS·GH KB
                    </span>
                    <span className="kui-rag-beam relative h-[2px] w-7 overflow-hidden rounded-full bg-[var(--border)]" />
                    <span className="font-mono-ui ai-shimmer text-[10.5px]">
                      {turn.toolName}
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1">
                    <Check className="h-3 w-3 text-[var(--text-2)]" />
                    <span className="font-mono-ui text-[11px] text-[var(--text-2)]">
                      {turn.toolName}
                    </span>
                    {turn.toolMs ? (
                      <span className="font-mono-ui text-[10px] text-[var(--text-3)]">
                        {turn.toolMs}ms
                      </span>
                    ) : null}
                  </div>
                )
              )}

              <div className="text-[15px] leading-relaxed text-[var(--text-2)]">
                {turn.tokens.length === 0 && turn.isStreaming ? (
                  <span className="ai-shimmer text-sm">{t.chat.thinking}</span>
                ) : (
                  <StreamingTokens
                    tokens={turn.tokens}
                    isStreaming={turn.isStreaming}
                  />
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

              {/* Suggested In-Site Route Guides & Follow-Up Chips */}
              {!turn.isStreaming &&
                ((turn.routeGuides && turn.routeGuides.length > 0) ||
                  (turn.followUps && turn.followUps.length > 0)) && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {turn.routeGuides?.map((g) => (
                      <button
                        key={`${g.route}-${g.label}`}
                        type="button"
                        onClick={() => onNavigate(g.route)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--invert-bg)] px-3 py-1 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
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
                        className="cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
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

      {/* Bottom Sticky Follow-Up Bar */}
      <div className="pb-16 pt-2 sm:pb-5">
        <form
          onSubmit={submit}
          className="kui-panel flex items-center gap-2 rounded-2xl p-2 focus-within:border-[var(--border-strong)]"
        >
          <input
            type="text"
            value={followUp}
            onChange={(e) => setFollowUp(e.target.value)}
            placeholder={t.chat.placeholder}
            className="w-full bg-transparent px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none"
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
    </motion.div>
  );
};
