import React, { useEffect, useState } from 'react';

export interface RulerSection {
  id: string;
  label: string;
}

interface MagneticScrollRulerProps {
  sections: RulerSection[];
}

const TOTAL_TICKS = 21;

/**
 * Precision vernier caliper scroll ruler calibrated to real DOM section positions
 * and continuous page scroll progress. Positioned cleanly in the upper-right rail
 * above the persistent bottom-right mini globe.
 */
export const MagneticScrollRuler: React.FC<MagneticScrollRulerProps> = ({ sections }) => {
  const [hoverTick, setHoverTick] = useState<number | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [scrollTick, setScrollTick] = useState(0);
  const [majorPositions, setMajorPositions] = useState<number[]>(() =>
    sections.map((_, i) =>
      sections.length > 1
        ? Math.round((i / (sections.length - 1)) * (TOTAL_TICKS - 1))
        : 0
    )
  );

  useEffect(() => {
    const computeLayout = () => {
      const docH = document.documentElement.scrollHeight;
      const winH = window.innerHeight;
      const maxScroll = Math.max(1, docH - winH);

      // Map each section to its real proportional position on the ruler
      const rawTicks = sections.map((sec, i) => {
        if (i === 0) return 0;
        if (i === sections.length - 1) return TOTAL_TICKS - 1;
        const el = document.getElementById(sec.id);
        if (!el) return Math.round((i / (sections.length - 1)) * (TOTAL_TICKS - 1));
        const top = el.getBoundingClientRect().top + window.scrollY - 76;
        const ratio = Math.max(0.1, Math.min(0.9, top / maxScroll));
        return Math.round(ratio * (TOTAL_TICKS - 1));
      });

      // Guarantee strictly increasing tick indices so labels never collide
      for (let i = 1; i < rawTicks.length; i++) {
        if (rawTicks[i] <= rawTicks[i - 1] + 2) {
          rawTicks[i] = Math.min(TOTAL_TICKS - 1, rawTicks[i - 1] + 3);
        }
      }
      setMajorPositions(rawTicks);
    };

    const onScroll = () => {
      const docH = document.documentElement.scrollHeight;
      const winH = window.innerHeight;
      const maxScroll = Math.max(1, docH - winH);
      const y = window.scrollY;
      const progress = Math.max(0, Math.min(1, y / maxScroll));
      setScrollTick(Math.round(progress * (TOTAL_TICKS - 1)));

      // Activate last section reliably when reaching page bottom
      if (y + winH >= docH - 28) {
        setActiveIdx(sections.length - 1);
        return;
      }

      // Reading-line detection: last section whose top crossed 190px from viewport top
      let current = 0;
      for (let i = 0; i < sections.length; i++) {
        const el = document.getElementById(sections[i].id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 190) {
          current = i;
        }
      }
      setActiveIdx(current);
    };

    computeLayout();
    onScroll();

    const ro = new ResizeObserver(() => {
      computeLayout();
      onScroll();
    });
    ro.observe(document.body);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', computeLayout, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', computeLayout);
    };
  }, [sections]);

  const jumpToSection = (sectionIdx: number) => {
    const sec = sections[sectionIdx];
    if (!sec) return;
    if (sectionIdx === 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(sec.id);
    if (el) {
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76);
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const jumpToTick = (tickIdx: number) => {
    const majorIdx = majorPositions.indexOf(tickIdx);
    if (majorIdx !== -1) {
      jumpToSection(majorIdx);
      return;
    }
    const docH = document.documentElement.scrollHeight;
    const winH = window.innerHeight;
    const maxScroll = Math.max(0, docH - winH);
    const ratio = tickIdx / (TOTAL_TICKS - 1);
    window.scrollTo({ top: Math.round(ratio * maxScroll), behavior: 'smooth' });
  };

  return (
    <aside
      aria-label="Page section ruler"
      onMouseLeave={() => setHoverTick(null)}
      className="fixed right-5 top-[38%] z-20 hidden -translate-y-1/2 flex-col items-end gap-[7px] xl:flex"
    >
      {Array.from({ length: TOTAL_TICKS }, (_, idx) => {
        const majorIdx = majorPositions.indexOf(idx);
        const isMajor = majorIdx !== -1;
        const isActiveSection = isMajor && majorIdx === activeIdx;
        const isScrollCursor = idx === scrollTick;

        const dist = hoverTick !== null ? Math.abs(idx - hoverTick) : 99;
        const proximity = dist < 4 ? Math.cos((dist / 4) * Math.PI * 0.5) : 0;
        const baseW = isMajor ? 18 : 8;
        const width = Math.round(
          baseW + proximity * 14 + (isActiveSection ? 6 : 0) + (isScrollCursor ? 5 : 0)
        );

        return (
          <button
            key={idx}
            type="button"
            onMouseEnter={() => setHoverTick(idx)}
            onClick={() => jumpToTick(idx)}
            className="group flex cursor-pointer items-center gap-2 py-[1px]"
            aria-label={isMajor ? sections[majorIdx].label : undefined}
          >
            {isMajor && (
              <span
                className={`font-mono-ui text-[10px] whitespace-nowrap transition-all duration-150 ${
                  isActiveSection || dist <= 2
                    ? 'translate-x-0 font-medium text-[var(--text)] opacity-100'
                    : 'translate-x-1 text-[var(--text-3)] opacity-50 group-hover:translate-x-0 group-hover:opacity-100'
                }`}
              >
                {sections[majorIdx].label}
              </span>
            )}
            <span
              className={`block rounded-full transition-all duration-150 ${
                isScrollCursor
                  ? 'h-[2.5px] bg-[var(--text)]'
                  : isActiveSection
                    ? 'h-[2px] bg-[var(--text)]'
                    : isMajor
                      ? 'h-[1.5px] bg-[var(--text-2)]'
                      : 'h-px bg-[var(--text-3)] opacity-45'
              }`}
              style={{ width }}
            />
          </button>
        );
      })}
    </aside>
  );
};
