import React, { useEffect, useRef, useState } from 'react';

/**
 * Lusion / Basement-inspired Smart Context Cursor Pill (Desktop pointer-fine only).
 * Keeps the native OS pointer intact for zero lag; surfaces a whisper-clean monochrome
 * action pill beside the cursor when hovering elements annotated with `data-cursor="..."`.
 */
export const ContextCursor: React.FC<{ enabled?: boolean }> = ({ enabled = true }) => {
  const pillRef = useRef<HTMLDivElement | null>(null);
  const [label, setLabel] = useState<string>('');
  const visibleRef = useRef(false);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let targetX = -200;
    let targetY = -200;
    let curX = -200;
    let curY = -200;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX + 16;
      targetY = e.clientY + 16;

      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const tagged = el?.closest('[data-cursor]') as HTMLElement | null;
      const nextLabel = tagged?.dataset.cursor?.trim() || '';

      if (!visibleRef.current && nextLabel) {
        curX = targetX;
        curY = targetY;
      }
      visibleRef.current = Boolean(nextLabel);
      setLabel((prev) => (prev === nextLabel ? prev : nextLabel));
    };

    const onLeave = () => {
      visibleRef.current = false;
      setLabel('');
    };

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      const node = pillRef.current;
      if (!node) return;
      curX += (targetX - curX) * 0.24;
      curY += (targetY - curY) * 0.24;
      node.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${
        visibleRef.current ? 1 : 0.85
      })`;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('mouseleave', onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={pillRef}
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-[120] hidden transition-opacity duration-150 will-change-transform md:block ${
        label ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="font-mono-ui flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--invert-bg)]/92 px-2.5 py-1 text-[9.5px] font-medium tracking-[0.16em] text-[var(--invert-text)] shadow-md backdrop-blur-md">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span>{label}</span>
      </div>
    </div>
  );
};
