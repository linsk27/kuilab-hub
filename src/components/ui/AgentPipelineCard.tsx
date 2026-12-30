import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Cpu,
  Database,
  GitBranch,
  Sparkles,
} from 'lucide-react';
import type { AgentPipelineStage, AgentPipelineStepId, LangCode } from '../../types/kui';

interface AgentPipelineCardProps {
  stages?: AgentPipelineStage[];
  toolName?: string;
  toolMs?: number;
  totalMs?: number;
  isStreaming: boolean;
  hasTokens?: boolean;
  lang: LangCode;
}

const STEP_COPY: Record<
  LangCode,
  {
    header: string;
    collapsedLabel: string;
    stepsDone: string;
    docsUnit: string;
    names: Record<AgentPipelineStepId, string>;
  }
> = {
  zh: {
    header: '小葵 · 智能执行流水线',
    collapsedLabel: '小葵执行轨迹',
    stepsDone: '步骤',
    docsUnit: '条知识',
    names: {
      intent: '意图理解',
      retrieve: '知识库检索',
      route: '卡片路由',
      generate: '小葵生成',
    },
  },
  en: {
    header: 'KUI-CHAN · AGENT PIPELINE',
    collapsedLabel: 'Agent Trace',
    stepsDone: 'steps',
    docsUnit: 'docs',
    names: {
      intent: 'Intent',
      retrieve: 'KB Search',
      route: 'UI Route',
      generate: 'Generate',
    },
  },
  ja: {
    header: '小葵 · エージェント処理パイプライン',
    collapsedLabel: '小葵の実行ログ',
    stepsDone: '工程',
    docsUnit: '件',
    names: {
      intent: '意図解析',
      retrieve: '知識検索',
      route: 'カード選択',
      generate: '回答生成',
    },
  },
  fr: {
    header: 'KUI-CHAN · PIPELINE AGENT',
    collapsedLabel: 'Trace IA',
    stepsDone: 'étapes',
    docsUnit: 'docs',
    names: {
      intent: 'Intention',
      retrieve: 'Recherche KB',
      route: 'Routage UI',
      generate: 'Génération',
    },
  },
};

const STEP_ICONS: Record<AgentPipelineStepId, React.ComponentType<{ className?: string }>> = {
  intent: Cpu,
  retrieve: Database,
  route: GitBranch,
  generate: Sparkles,
};

export const AgentPipelineCard: React.FC<AgentPipelineCardProps> = ({
  stages,
  toolName,
  toolMs,
  totalMs,
  isStreaming,
  hasTokens = false,
  lang,
}) => {
  const copy = STEP_COPY[lang];
  const [expanded, setExpanded] = useState(isStreaming);
  // Staggered visual choreography so 1ms backend steps visibly flow 01 -> 02 -> 03 -> 04
  // instead of jumping straight to step 04 on Frame 0 (snaps immediately once tokens stream).
  const [visualStep, setVisualStep] = useState(isStreaming ? 0 : 3);

  useEffect(() => {
    if (!isStreaming || hasTokens) {
      setVisualStep(3);
      return;
    }
    if (visualStep >= 3) return;
    const timer = window.setTimeout(() => {
      setVisualStep((s) => Math.min(3, s + 1));
    }, 240);
    return () => window.clearTimeout(timer);
  }, [isStreaming, hasTokens, visualStep]);

  // Auto-expand while running, smoothly compact once generation finishes
  useEffect(() => {
    if (isStreaming) {
      setExpanded(true);
    } else {
      const timer = window.setTimeout(() => setExpanded(false), 650);
      return () => window.clearTimeout(timer);
    }
  }, [isStreaming]);

  const rawList: AgentPipelineStage[] =
    stages && stages.length > 0
      ? stages
      : [
          { step: 'intent', status: isStreaming ? 'running' : 'done' },
          { step: 'retrieve', status: isStreaming ? 'pending' : 'done' },
          { step: 'route', status: isStreaming ? 'pending' : 'done' },
          { step: 'generate', status: isStreaming ? 'pending' : 'done' },
        ];

  const list: AgentPipelineStage[] = rawList.map((st, idx) => {
    if (!isStreaming || hasTokens) return st;
    if (idx < visualStep) return st;
    if (idx === visualStep) {
      return { ...st, status: 'running' };
    }
    return { ...st, status: 'pending' };
  });

  const doneCount = list.filter((s) => s.status === 'done').length;
  const retrieveStage = list.find((s) => s.step === 'retrieve');
  const routeStage = list.find((s) => s.step === 'route');
  const genStage = list.find((s) => s.step === 'generate');
  const activeStage = list.find((s) => s.status === 'running') || list[list.length - 1];

  const latency = totalMs || genStage?.ms || toolMs;
  const rawModel = genStage?.model || routeStage?.model || '';
  const modelLabel = rawModel.replace(/-\d{6}$/, '');
  const docCount = retrieveStage?.docCount;
  const sources = retrieveStage?.sources || [];

  return (
    <div className="w-full max-w-2xl">
      {/* Compact Header / Toggle Pill */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`group inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full border px-3 py-1 transition-all ${
          isStreaming
            ? 'border-[var(--border-strong)] bg-[var(--surface-solid)] shadow-xs'
            : 'border-[var(--border)] bg-[var(--surface)]/85 hover:border-[var(--border-strong)] hover:bg-[var(--surface-solid)]'
        }`}
      >
        {isStreaming ? (
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
          </span>
        ) : (
          <Check className="h-3 w-3 shrink-0 text-[var(--text-2)]" />
        )}

        <span className="font-mono-ui truncate text-[10.5px] font-medium text-[var(--text)]">
          {isStreaming
            ? `${copy.names[activeStage.step]}…`
            : copy.collapsedLabel}
        </span>

        <span className="font-mono-ui hidden text-[10px] text-[var(--text-3)] sm:inline">
          · {doneCount}/{list.length} {copy.stepsDone}
        </span>

        {typeof docCount === 'number' && docCount > 0 && (
          <span className="font-mono-ui rounded-md border border-[var(--border)] bg-[var(--bg)]/70 px-1.5 py-0.5 text-[9.5px] text-[var(--text-2)]">
            KB {docCount}
          </span>
        )}

        {modelLabel && (
          <span className="font-mono-ui hidden rounded-md border border-[var(--border)] bg-[var(--bg)]/70 px-1.5 py-0.5 text-[9.5px] text-[var(--text-3)] sm:inline">
            {modelLabel}
          </span>
        )}

        {latency ? (
          <span className="font-mono-ui shrink-0 text-[10px] text-[var(--text-3)]">
            {latency}ms
          </span>
        ) : null}

        <ChevronDown
          className={`h-3 w-3 shrink-0 text-[var(--text-3)] transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expandable 4-Stage Precision Terminal Card */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -4 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/92 p-3 shadow-xs backdrop-blur-md sm:p-3.5">
              {/* Micro Terminal Header */}
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <span className="font-mono-ui text-[9.5px] tracking-[0.16em] text-[var(--text-3)]">
                  {copy.header}
                </span>
                {toolName && (
                  <span className="font-mono-ui max-w-[55%] truncate text-[9.5px] text-[var(--text-3)]">
                    {toolName}
                  </span>
                )}
              </div>

              {/* 4-Step Connected Pipeline Grid */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {list.map((st, idx) => {
                  const Icon = STEP_ICONS[st.step];
                  const isRunning = st.status === 'running';
                  const isDone = st.status === 'done';

                  return (
                    <div
                      key={st.step}
                      className={`relative flex flex-col justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition-all ${
                        isRunning
                          ? 'border-[var(--border-strong)] bg-[var(--surface-solid)] shadow-xs'
                          : isDone
                            ? 'border-[var(--border)] bg-[var(--bg)]/55'
                            : 'border-[var(--border)]/60 bg-transparent opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-ui text-[9px] text-[var(--text-3)]">
                          0{idx + 1}
                        </span>
                        {isRunning ? (
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-400" />
                          </span>
                        ) : isDone ? (
                          <Check className="h-3 w-3 text-[var(--text-2)]" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--border-strong)]" />
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Icon
                          className={`h-3 w-3 shrink-0 ${
                            isRunning
                              ? 'text-amber-500 dark:text-amber-300'
                              : isDone
                                ? 'text-[var(--text)]'
                                : 'text-[var(--text-3)]'
                          }`}
                        />
                        <span
                          className={`truncate text-[11px] font-medium ${
                            isRunning || isDone ? 'text-[var(--text)]' : 'text-[var(--text-3)]'
                          }`}
                        >
                          {copy.names[st.step]}
                        </span>
                      </div>

                      <div className="font-mono-ui flex items-center justify-between gap-1 text-[9px] text-[var(--text-3)]">
                        <span className="truncate">
                          {st.step === 'retrieve' && typeof st.docCount === 'number'
                            ? `${st.docCount} ${copy.docsUnit}`
                            : st.step === 'generate' && st.model
                              ? st.model.replace(/-\d{6}$/, '')
                              : st.detail || (isRunning ? 'running' : '—')}
                        </span>
                        {typeof st.ms === 'number' && isDone && (
                          <span className="shrink-0 opacity-75">{st.ms}ms</span>
                        )}
                      </div>

                      {/* Subtle running progress rail along bottom of active step */}
                      {isRunning && (
                        <div className="kui-rag-beam pointer-events-none absolute inset-x-2 bottom-0 h-[2px] overflow-hidden rounded-full bg-[var(--border)]" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Grounded KB Sources Ticker (if any retrieved) */}
              {sources.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--text-3)]">
                    SOURCES:
                  </span>
                  {sources.map((src, i) => (
                    <span
                      key={`${src}-${i}`}
                      className="font-mono-ui max-w-[180px] truncate rounded-md border border-[var(--border)] bg-[var(--bg)]/70 px-1.5 py-0.5 text-[9.5px] text-[var(--text-2)]"
                    >
                      {src}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
