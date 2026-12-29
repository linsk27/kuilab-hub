import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface TokenSlice {
  id: number;
  text: string;
  tokenId: number;
}

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 95000) + 1200;
}

function splitTokens(input: string): TokenSlice[] {
  const matches =
    input.match(/([\u4e00-\u9fff]{1,2}|[A-Za-z]+|\d+|\s+|[^\sA-Za-z\d\u4e00-\u9fff])/g) || [];
  return matches.slice(0, 24).map((text, id) => ({
    id,
    text,
    tokenId: hashId(text),
  }));
}

function attentionWeights(tokens: TokenSlice[], focus: number): number[] {
  if (tokens.length === 0) return [];
  const src = tokens[focus] ?? tokens[0];
  const raw = tokens.map((tok, i) => {
    if (i === focus) return 1.8;
    const dist = Math.abs(i - focus);
    const local = Math.exp(-dist * 0.34);
    const affinity = ((src.tokenId * 31 + tok.tokenId * 13) % 100) / 180;
    const spacePenalty = /^\s+$/.test(tok.text) ? -1.4 : 0;
    return local + affinity + spacePenalty;
  });
  const m = Math.max(...raw);
  const ex = raw.map((v) => Math.exp((v - m) * 1.4));
  const sum = ex.reduce((a, b) => a + b, 0) || 1;
  return ex.map((v) => v / sum);
}

/**
 * Compact live tokenizer & collapsible self-attention strip woven directly under the Home AI prompt bar.
 */
export const InlineTokenStrip: React.FC<{ text: string }> = ({ text }) => {
  const [focusIdx, setFocusIdx] = useState(0);
  const [showArcs, setShowArcs] = useState(false);

  const tokens = useMemo(() => splitTokens(text), [text]);
  const safeIdx = Math.min(focusIdx, Math.max(0, tokens.length - 1));
  const weights = useMemo(() => attentionWeights(tokens, safeIdx), [tokens, safeIdx]);

  if (!text.trim() || tokens.length === 0) return null;

  const visible = tokens.slice(0, 14);
  const svgW = 460;
  const stepX = visible.length > 1 ? (svgW - 44) / (visible.length - 1) : 0;

  return (
    <div className="kui-panel mt-2.5 rounded-xl px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {tokens.map((tok, idx) => {
            const active = idx === safeIdx;
            const w = weights[idx] ?? 0;
            const display = tok.text === ' ' ? '␣' : tok.text;
            return (
              <button
                key={`${tok.id}-${tok.tokenId}`}
                type="button"
                onMouseEnter={() => setFocusIdx(idx)}
                onClick={() => {
                  setFocusIdx(idx);
                  setShowArcs(true);
                }}
                className={`font-mono-ui cursor-pointer rounded-md border px-1.5 py-0.5 text-[10.5px] transition ${
                  active
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                    : 'border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]'
                }`}
                style={
                  active
                    ? undefined
                    : {
                        backgroundColor: `color-mix(in srgb, var(--text) ${Math.round(
                          (0.08 + w * 0.4) * 100
                        )}%, transparent)`,
                      }
                }
              >
                {display}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowArcs((v) => !v)}
          className="font-mono-ui inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        >
          {tokens.length} tok
          {showArcs ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {showArcs && visible.length > 1 && (
        <div className="mt-2 border-t border-[var(--border)] pt-2">
          <svg viewBox={`0 0 ${svgW} 82`} className="h-20 w-full overflow-visible">
            {visible.map((tok, i) => {
              const srcX = 22 + Math.min(safeIdx, visible.length - 1) * stepX;
              const dstX = 22 + i * stepX;
              const w = weights[i] ?? 0;
              if (i === safeIdx || w < 0.04) return null;
              const midX = (srcX + dstX) / 2;
              const ctrlY = Math.max(8, 56 - Math.abs(dstX - srcX) * 0.24 - w * 28);
              return (
                <path
                  key={`a-${i}`}
                  d={`M ${srcX} 60 Q ${midX} ${ctrlY} ${dstX} 60`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={0.7 + w * 3.2}
                  opacity={Math.min(0.9, 0.16 + w * 2)}
                  className="text-[var(--text)]"
                />
              );
            })}
            {visible.map((tok, i) => {
              const x = 22 + i * stepX;
              const isAct = i === safeIdx;
              const lbl = tok.text.trim() === '' ? '␣' : tok.text.slice(0, 3);
              return (
                <g key={`n-${i}`} onMouseEnter={() => setFocusIdx(i)} className="cursor-pointer">
                  <circle
                    cx={x}
                    cy={60}
                    r={isAct ? 3.5 : 2.2}
                    fill="currentColor"
                    opacity={isAct ? 1 : 0.45}
                    className="text-[var(--text)]"
                  />
                  <text
                    x={x}
                    y={75}
                    textAnchor="middle"
                    fontSize="9"
                    fill="currentColor"
                    opacity={isAct ? 1 : 0.65}
                    className="font-mono-ui text-[var(--text)]"
                  >
                    {lbl}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
