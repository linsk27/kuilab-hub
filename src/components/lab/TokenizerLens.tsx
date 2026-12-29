import React, { useMemo, useState } from 'react';

interface TokenItem {
  id: number;
  text: string;
  tokenId: number;
  bytes: number;
  shade: number;
}

const PRESETS = [
  'KUI Agent 使用 RAG 检索 gblog 并生成实时交互界面。',
  'Attention(Q, K, V) = softmax(QK^T / sqrt(d_k)) V',
  '用纯白与深灰构建极简 AI 个人实验室，代码与设计同等重要。',
  'async function streamAgent(prompt: string): Promise<Response>',
];

const SHADE_OPACITIES = [0.08, 0.14, 0.2, 0.26, 0.12, 0.18];

function hashTokenId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 98000) + 1200;
}

/**
 * Lightweight BPE-like tokenizer for English subwords, Chinese 1-2 char chunks, numbers & symbols.
 */
function tokenize(input: string): TokenItem[] {
  const regex =
    /([\u4e00-\u9fff]{1,2}|[A-Za-z]+(?:'[a-z]+)?|\d+|\s+|[^\sA-Za-z\d\u4e00-\u9fff])/g;
  const raw = input.match(regex) || [];
  const merged: string[] = [];

  for (const piece of raw) {
    if (/^[A-Za-z]{8,}$/.test(piece)) {
      const splitAt = Math.ceil(piece.length * 0.55);
      merged.push(piece.slice(0, splitAt), piece.slice(splitAt));
    } else if (/^\s+$/.test(piece) && merged.length > 0 && merged[merged.length - 1] !== '\n') {
      merged.push(piece);
    } else {
      merged.push(piece);
    }
  }

  return merged.slice(0, 48).map((text, idx) => ({
    id: idx,
    text,
    tokenId: hashTokenId(text),
    bytes: new TextEncoder().encode(text).length,
    shade: idx % SHADE_OPACITIES.length,
  }));
}

/**
 * Deterministic semantic/positional attention weights from activeIdx to all other tokens.
 */
function computeAttention(tokens: TokenItem[], activeIdx: number): number[] {
  if (tokens.length === 0 || activeIdx < 0 || activeIdx >= tokens.length) return [];
  const src = tokens[activeIdx];
  const rawScores = tokens.map((tok, i) => {
    if (i === activeIdx) return 1.8;
    const dist = Math.abs(i - activeIdx);
    const localBias = Math.exp(-dist * 0.28);
    const sameType =
      (/[\u4e00-\u9fff]/.test(src.text) && /[\u4e00-\u9fff]/.test(tok.text)) ||
      (/[A-Za-z]/.test(src.text) && /[A-Za-z]/.test(tok.text))
        ? 0.42
        : 0.1;
    const hashAffinity = ((src.tokenId * 31 + tok.tokenId * 17) % 100) / 160;
    const isSpace = /^\s+$/.test(tok.text) ? -1.4 : 0;
    return localBias + sameType + hashAffinity + isSpace;
  });

  const maxS = Math.max(...rawScores);
  const exps = rawScores.map((s) => Math.exp((s - maxS) * 1.4));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export const TokenizerLens: React.FC = () => {
  const [text, setText] = useState(PRESETS[0]);
  const [activeIdx, setActiveIdx] = useState(0);

  const tokens = useMemo(() => tokenize(text), [text]);
  const safeIdx = Math.min(activeIdx, Math.max(0, tokens.length - 1));
  const weights = useMemo(() => computeAttention(tokens, safeIdx), [tokens, safeIdx]);

  const totalBytes = useMemo(
    () => tokens.reduce((acc, t) => acc + t.bytes, 0),
    [tokens]
  );

  // Top attended targets (excluding self & whitespace)
  const topTargets = useMemo(() => {
    return tokens
      .map((t, idx) => ({ ...t, weight: weights[idx] ?? 0 }))
      .filter((t) => t.id !== safeIdx && !/^\s+$/.test(t.text))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 5);
  }, [tokens, weights, safeIdx]);

  const svgWidth = 760;
  const svgHeight = 148;
  const visibleArcTokens = tokens.slice(0, 20);
  const stepX =
    visibleArcTokens.length > 1
      ? (svgWidth - 64) / (visibleArcTokens.length - 1)
      : 0;

  return (
    <div className="kui-panel space-y-5 rounded-2xl p-5 sm:p-6">
      {/* Presets + Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setText(p);
                setActiveIdx(0);
              }}
              className={`font-mono-ui cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] transition ${
                text === p
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              示例 0{idx + 1}
            </button>
          ))}
        </div>

        <div className="font-mono-ui flex items-center gap-3 text-[11px] text-[var(--text-2)]">
          <span>{tokens.length} TOKENS</span>
          <span>·</span>
          <span>{text.length} CHARS</span>
          <span>·</span>
          <span>{totalBytes} BYTES</span>
        </div>
      </div>

      {/* Prompt Input */}
      <input
        type="text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActiveIdx(0);
        }}
        placeholder="输入任意中英文或代码，观察实时分词与注意力权重..."
        className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none"
      />

      {/* Interactive Token Slices */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
        <div className="flex flex-wrap gap-1.5">
          {tokens.map((tok, idx) => {
            const isActive = idx === safeIdx;
            const w = weights[idx] ?? 0;
            const label = tok.text === ' ' ? '·' : tok.text;
            return (
              <button
                key={`${tok.id}-${tok.tokenId}`}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
                className={`group relative cursor-pointer rounded-lg border px-2.5 py-1.5 text-left transition ${
                  isActive
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                    : 'border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]'
                }`}
                style={
                  isActive
                    ? undefined
                    : {
                        backgroundColor: `color-mix(in srgb, var(--text) ${Math.round(
                          (SHADE_OPACITIES[tok.shade] + w * 0.45) * 100
                        )}%, transparent)`,
                      }
                }
              >
                <div className="text-xs font-medium leading-none">{label}</div>
                <div className="font-mono-ui mt-1 text-[9.5px] opacity-65">
                  #{tok.tokenId}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Curved Attention Arc Visualizer (SVG) */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
        <div className="font-mono-ui mb-2 flex items-center justify-between text-[11px] text-[var(--text-3)]">
          <span>
            SELF-ATTENTION HEAD · FOCUS [{tokens[safeIdx]?.text ?? ''}]
          </span>
          <span>HOVER TOKENS TO INSPECT WEIGHTS</span>
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-36 w-full overflow-visible"
          aria-label="Attention weight arcs"
        >
          {visibleArcTokens.map((tok, i) => {
            const srcX = 32 + Math.min(safeIdx, visibleArcTokens.length - 1) * stepX;
            const dstX = 32 + i * stepX;
            const w = weights[i] ?? 0;
            if (i === safeIdx || w < 0.03) return null;
            const midX = (srcX + dstX) / 2;
            const span = Math.abs(dstX - srcX);
            const ctrlY = Math.max(12, 114 - span * 0.28 - w * 40);
            return (
              <path
                key={`arc-${i}`}
                d={`M ${srcX} 118 Q ${midX} ${ctrlY} ${dstX} 118`}
                fill="none"
                stroke="currentColor"
                strokeWidth={0.8 + w * 4.5}
                opacity={Math.min(0.92, 0.14 + w * 2.2)}
                className="text-[var(--text)] transition-all duration-200"
              />
            );
          })}

          {visibleArcTokens.map((tok, i) => {
            const x = 32 + i * stepX;
            const isActive = i === safeIdx;
            const label =
              tok.text.trim() === ''
                ? '␣'
                : tok.text.length > 4
                  ? `${tok.text.slice(0, 4)}…`
                  : tok.text;
            return (
              <g
                key={`node-${i}`}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(i)}
              >
                <circle
                  cx={x}
                  cy={118}
                  r={isActive ? 5 : 3}
                  fill="currentColor"
                  opacity={isActive ? 1 : 0.45 + (weights[i] ?? 0) * 0.55}
                  className="text-[var(--text)]"
                />
                <text
                  x={x}
                  y={138}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity={isActive ? 1 : 0.62}
                  className="font-mono-ui text-[var(--text)]"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Top Attended Targets */}
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3 sm:grid-cols-5">
          {topTargets.map((t) => (
            <div
              key={t.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-solid)] px-2.5 py-1.5"
            >
              <div className="truncate text-xs font-medium text-[var(--text)]">
                {t.text}
              </div>
              <div className="font-mono-ui mt-1 flex items-center justify-between text-[10px] text-[var(--text-3)]">
                <span>ATTN</span>
                <span className="text-[var(--text)]">{(t.weight * 100).toFixed(1)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
