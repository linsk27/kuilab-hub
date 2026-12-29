import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Send, Trash2, Undo2 } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode } from '../../types/kui';
import { emitIslandPulse } from '../ui/DynamicIsland';
import { ParticleButton } from '../ui/ParticleButton';

type Stroke = [number, number][];

interface GuestEntry {
  id: string;
  name: string;
  message: string;
  strokes: Stroke[];
  createdAt: string;
}

function strokesToSvgPath(strokes: Stroke[]): string {
  return strokes
    .filter((s) => s.length >= 2)
    .map(
      (s) =>
        `M ${s[0][0]} ${s[0][1]} ` +
        s
          .slice(1)
          .map((p) => `L ${p[0]} ${p[1]}`)
          .join(' ')
    )
    .join(' ');
}

export const VisitorSignatureWall: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const t = TRANSLATIONS[lang].guestbook;
  const [entries, setEntries] = useState<GuestEntry[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState('');

  const padRef = useRef<SVGSVGElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    fetch('/api/guestbook')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.entries)) setEntries(d.entries);
      })
      .catch(() => {});
  }, []);

  const toLocalPoint = (e: React.PointerEvent<SVGSVGElement>): [number, number] | null => {
    const svg = padRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 40;
    return [
      Math.max(0, Math.min(100, Math.round(x * 10) / 10)),
      Math.max(0, Math.min(40, Math.round(y * 10) / 10)),
    ];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!message.trim() && strokes.length === 0) {
      setStatus(t.emptyErr);
      return;
    }
    setSubmitting(true);
    setStatus('');
    try {
      const resp = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || t.defaultName,
          message: message.trim(),
          strokes,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatus(data?.error || t.submitFail);
      } else {
        if (Array.isArray(data.entries)) setEntries(data.entries);
        setMessage('');
        setStrokes([]);
        setStatus(t.signed);
        emitIslandPulse(t.signedToast, 'SIGN');
        window.setTimeout(() => setStatus(''), 1800);
      }
    } catch {
      setStatus(t.networkErr);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="kui-panel rounded-2xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PenTool className="h-4 w-4 text-[var(--text)]" />
          <span className="font-mono-ui text-xs font-semibold tracking-wider text-[var(--text)]">
            {t.header}
          </span>
        </div>
        <span className="font-mono-ui text-[11px] text-[var(--text-3)]">
          {entries.length} {t.countSuffix}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Freehand Ink Signature Composer */}
        <form onSubmit={handleSubmit} className="space-y-3 lg:col-span-5">
          <div className="relative overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg)]">
            <svg
              ref={padRef}
              viewBox="0 0 100 40"
              onPointerDown={(e) => {
                const pt = toLocalPoint(e);
                if (!pt) return;
                drawingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setStrokes((prev) => [...prev.slice(-22), [pt]]);
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return;
                const pt = toLocalPoint(e);
                if (!pt) return;
                setStrokes((prev) => {
                  if (prev.length === 0) return [[pt]];
                  const last = prev[prev.length - 1];
                  if (last.length >= 88) return prev;
                  const prevPt = last[last.length - 1];
                  if (Math.hypot(pt[0] - prevPt[0], pt[1] - prevPt[1]) < 0.7) return prev;
                  const next = prev.slice(0, -1);
                  next.push([...last, pt]);
                  return next;
                });
              }}
              onPointerUp={() => {
                drawingRef.current = false;
              }}
              onPointerLeave={() => {
                drawingRef.current = false;
              }}
              className="block aspect-[5/2] w-full cursor-crosshair select-none touch-none"
              aria-label="Freehand signature pad"
            >
              {strokes.length === 0 && (
                <text
                  x="50"
                  y="22"
                  textAnchor="middle"
                  fontSize="4.2"
                  fill="currentColor"
                  opacity="0.35"
                  className="font-mono-ui text-[var(--text)]"
                >
                  {t.drawHint}
                </text>
              )}
              <path
                d={strokesToSvgPath(strokes)}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[var(--text)]"
              />
            </svg>

            <div className="absolute right-2 top-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setStrokes((s) => s.slice(0, -1))}
                disabled={strokes.length === 0}
                title={t.undo}
                className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--text-2)] hover:text-[var(--text)] disabled:opacity-35"
              >
                <Undo2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setStrokes([])}
                disabled={strokes.length === 0}
                title={t.clear}
                className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--text-2)] hover:text-[var(--text)] disabled:opacity-35"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.namePlaceholder}
              maxLength={24}
              className="w-full shrink-0 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--text-3)] focus:border-[var(--border-strong)] focus:outline-none sm:w-28"
            />
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.msgPlaceholder}
              maxLength={140}
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--text-3)] focus:border-[var(--border-strong)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
              {status || t.footerHint}
            </span>
            <ParticleButton
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--invert-bg)] px-3.5 py-2 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? t.submitting : t.submit}
            </ParticleButton>
          </div>
        </form>

        {/* Right: Persisted Signature Cards */}
        <div className="grid max-h-[260px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:col-span-7">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
            >
              {entry.strokes && entry.strokes.length > 0 && (
                <svg viewBox="0 0 100 40" className="mb-2 h-12 w-full">
                  <path
                    d={strokesToSvgPath(entry.strokes)}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-[var(--text)]"
                  />
                </svg>
              )}
              {entry.message && (
                <p className="text-xs leading-relaxed text-[var(--text-2)]">
                  {entry.message}
                </p>
              )}
              <div className="font-mono-ui mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[10px] text-[var(--text-3)]">
                <span className="font-medium text-[var(--text)]">{entry.name}</span>
                <span>{(entry.createdAt || '').slice(0, 10)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
