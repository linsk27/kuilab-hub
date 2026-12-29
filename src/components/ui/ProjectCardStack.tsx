import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Globe } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode, ProjectItem } from '../../types/kui';

interface ProjectCardStackProps {
  projects: ProjectItem[];
  lang: LangCode;
  onPreviewUrl: (title: string, url: string) => void;
}

/**
 * Draggable 3D stacked project deck (Skiper UI / Cult UI style).
 * Drag top card left/right past threshold to fling it to the back of the deck.
 */
export const ProjectCardStack: React.FC<ProjectCardStackProps> = ({
  projects,
  lang,
  onPreviewUrl,
}) => {
  const t = TRANSLATIONS[lang].workTabs;
  const [deck, setDeck] = useState<ProjectItem[]>(projects);
  const [exitDir, setExitDir] = useState(1);

  // Sync localized project texts without losing current deck order
  useEffect(() => {
    setDeck((prev) =>
      prev.map((item) => projects.find((p) => p.id === item.id) || item)
    );
  }, [projects]);

  const rotateNext = (dir = 1) => {
    setExitDir(dir);
    setDeck((prev) => (prev.length > 1 ? [...prev.slice(1), prev[0]] : prev));
  };

  const rotatePrev = () => {
    setExitDir(-1);
    setDeck((prev) =>
      prev.length > 1 ? [prev[prev.length - 1], ...prev.slice(0, -1)] : prev
    );
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 65 || Math.abs(info.velocity.x) > 360) {
      rotateNext(info.offset.x >= 0 ? 1 : -1);
    }
  };

  const visible = deck.slice(0, 4);

  return (
    <div className="flex flex-col items-center py-3 sm:py-4">
      <div className="relative h-[348px] w-full max-w-[460px] sm:h-[320px]">
        <AnimatePresence initial={false} mode="popLayout">
          {visible.map((p, idx) => {
            const isTop = idx === 0;
            const scale = 1 - idx * 0.05;
            const y = idx * 14;
            const rotate = idx === 0 ? 0 : idx % 2 === 1 ? -2.2 : 2.2;

            return (
              <motion.div
                key={p.id}
                style={{ zIndex: visible.length - idx }}
                initial={{ scale: 0.88, y: 42, opacity: 0 }}
                animate={{
                  scale,
                  y,
                  rotate,
                  opacity: 1 - idx * 0.16,
                }}
                exit={{
                  x: exitDir * 320,
                  rotate: exitDir * 16,
                  opacity: 0,
                  transition: { duration: 0.24 },
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                drag={isTop ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.85}
                whileDrag={{ scale: 1.02, cursor: 'grabbing' }}
                onDragEnd={isTop ? handleDragEnd : undefined}
                className={`kui-panel absolute inset-0 flex flex-col justify-between rounded-2xl border p-6 shadow-xl select-none ${
                  isTop
                    ? 'cursor-grab border-[var(--border-strong)] bg-[var(--surface)]'
                    : 'pointer-events-none border-[var(--border)] bg-[var(--surface-solid)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ui rounded-md border border-[var(--border)] px-2 py-0.5 text-[10.5px] text-[var(--text-2)]">
                      {p.category}
                    </span>
                    <span className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
                      {t.dragHint}
                    </span>
                  </div>

                  <h3 className="mt-4 text-2xl font-bold tracking-tight text-[var(--text)]">
                    {p.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-2)]">
                    {p.summary}
                  </p>
                </div>

                <div>
                  <div className="mb-4 flex flex-wrap gap-1.5">
                    {p.stack.map((s) => (
                      <span
                        key={s}
                        className="font-mono-ui rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[10.5px] text-[var(--text-2)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewUrl(p.name, p.embedUrl);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--invert-bg)] px-3.5 py-2 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {t.previewHere}
                    </button>

                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                    >
                      {t.openOriginal}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Deck Controls */}
      <div className="mt-10 flex items-center gap-3">
        <button
          type="button"
          onClick={rotatePrev}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
          aria-label="Previous card"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="font-mono-ui text-xs text-[var(--text-2)]">
          {deck[0]?.name} · {projects.findIndex((x) => x.id === deck[0]?.id) + 1}/{projects.length}
        </span>
        <button
          type="button"
          onClick={() => rotateNext(1)}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
          aria-label="Next card"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
