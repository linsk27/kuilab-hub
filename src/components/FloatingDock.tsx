import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { Briefcase, Gamepad2, Globe, Sparkles, User } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode, PageRoute } from '../types/kui';
import { sfx } from '../utils/sfx';

interface FloatingDockProps {
  route: PageRoute;
  lang: LangCode;
  onNavigate: (route: PageRoute) => void;
}

interface DockItemSpec {
  id: PageRoute;
  match: PageRoute[];
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MagneticDockButton: React.FC<{
  item: DockItemSpec;
  active: boolean;
  isTouch: boolean;
  mouseX: MotionValue<number>;
  onNavigate: (route: PageRoute) => void;
}> = ({ item, active, isTouch, mouseX, onNavigate }) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const Icon = item.icon;

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds) return 999;
    return val - (bounds.x + bounds.width / 2);
  });

  // Smooth macOS-style proximity wave magnification on fine pointers (36px -> 50px)
  const sizeSync = useTransform(distance, [-110, 0, 110], [36, 50, 36]);
  const size = useSpring(sizeSync, { mass: 0.14, stiffness: 260, damping: 18 });

  const liftSync = useTransform(distance, [-110, 0, 110], [0, -6, 0]);
  const y = useSpring(liftSync, { mass: 0.14, stiffness: 260, damping: 18 });

  return (
    <motion.button
      ref={ref}
      type="button"
      style={isTouch ? undefined : { width: size, height: size, y }}
      whileTap={{ scale: 0.92 }}
      onClick={() => {
        sfx.tick(680, 0.028);
        onNavigate(item.id);
      }}
      title={item.label}
      aria-label={item.label}
      className={
        isTouch
          ? `flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
              active
                ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'text-[var(--text-2)] active:bg-[var(--surface-hover)]'
            }`
          : `group relative flex cursor-pointer items-center justify-center rounded-full transition-colors ${
              active
                ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
            }`
      }
    >
      <Icon className={isTouch ? 'h-[18px] w-[18px]' : 'h-4 w-4'} />
      {!isTouch && (
        <span className="font-mono-ui pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--surface-solid)] px-2 py-0.5 text-[10px] text-[var(--text)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
          {item.label}
        </span>
      )}
    </motion.button>
  );
};

const FloatingDockInner: React.FC<FloatingDockProps> = ({ route, lang, onNavigate }) => {
  const mouseX = useMotionValue(Infinity);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setIsTouch(mq.matches || window.innerWidth < 640);
    sync();
    mq.addEventListener?.('change', sync);
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      mq.removeEventListener?.('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  const t = TRANSLATIONS[lang];
  const localizedItems: DockItemSpec[] = [
    { id: 'home', match: ['home'], label: t.dock.home, icon: Sparkles },
    { id: 'writing', match: ['writing', 'projects'], label: t.dock.work, icon: Briefcase },
    { id: 'sites', match: ['sites'], label: t.dock.sites, icon: Globe },
    { id: 'lab', match: ['lab'], label: t.dock.play, icon: Gamepad2 },
    { id: 'about', match: ['about'], label: t.dock.about, icon: User },
  ];

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:fixed md:bottom-5">
      <nav
        aria-label="Primary navigation"
        onMouseMove={isTouch ? undefined : (e) => mouseX.set(e.pageX)}
        onMouseLeave={isTouch ? undefined : () => mouseX.set(Infinity)}
        className={`kui-glass pointer-events-auto flex items-center rounded-full ${
          isTouch ? 'h-[52px] gap-1.5 px-2.5' : 'h-[50px] items-end gap-1.5 px-2.5 pb-1.5'
        }`}
      >
        {localizedItems.map((item) => (
          <MagneticDockButton
            key={item.id}
            item={item}
            active={item.match.includes(route)}
            isTouch={isTouch}
            mouseX={mouseX}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
    </div>
  );
};

export const FloatingDock = React.memo(FloatingDockInner);
