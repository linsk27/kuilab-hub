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
import { hapticTick } from '../utils/haptics';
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

  // Enhanced Apple macOS / React Bits Gaussian proximity magnification (38px -> 58px + 1.28x icon + -10px lift)
  const sizeSync = useTransform(distance, [-145, -70, 0, 70, 145], [38, 46, 58, 46, 38]);
  const size = useSpring(sizeSync, { mass: 0.12, stiffness: 280, damping: 16 });

  const liftSync = useTransform(distance, [-145, -70, 0, 70, 145], [0, -3, -10, -3, 0]);
  const y = useSpring(liftSync, { mass: 0.12, stiffness: 280, damping: 16 });

  const iconScaleSync = useTransform(distance, [-145, 0, 145], [1, 1.3, 1]);
  const iconScale = useSpring(iconScaleSync, { mass: 0.12, stiffness: 280, damping: 16 });

  return (
    <motion.button
      ref={ref}
      type="button"
      style={isTouch ? undefined : { width: size, height: size, y }}
      whileTap={{ scale: 0.9 }}
      onClick={() => {
        sfx.tick(680, 0.028);
        hapticTick(8);
        onNavigate(item.id);
      }}
      title={item.label}
      aria-label={item.label}
      className={
        isTouch
          ? `relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
              active
                ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'text-[var(--text-2)] active:bg-[var(--surface-hover)]'
            }`
          : `group relative flex cursor-pointer items-center justify-center rounded-full transition-colors ${
              active
                ? 'bg-[var(--invert-bg)] text-[var(--invert-text)] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.45)]'
                : 'text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
            }`
      }
    >
      <motion.span
        style={isTouch ? undefined : { scale: iconScale }}
        className="flex items-center justify-center"
      >
        <Icon className={isTouch ? 'h-[18px] w-[18px]' : 'h-4 w-4'} />
      </motion.span>

      {/* Subtle macOS active indicator dot beneath active route */}
      {active && !isTouch && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--text)] opacity-75"
        />
      )}

      {!isTouch && (
        <span className="font-mono-ui pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--surface-solid)]/95 px-2.5 py-0.5 text-[10px] text-[var(--text)] opacity-0 shadow-md backdrop-blur-md transition-all duration-150 group-hover:-top-10 group-hover:opacity-100">
          {item.label}
        </span>
      )}
    </motion.button>
  );
};

const FloatingDockInner: React.FC<FloatingDockProps> = ({ route, lang, onNavigate }) => {
  const mouseX = useMotionValue(Infinity);
  const navRef = useRef<HTMLElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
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

  const handleDockMove = (e: React.MouseEvent<HTMLElement>) => {
    mouseX.set(e.pageX);
    if (navRef.current && sheenRef.current) {
      const rect = navRef.current.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      sheenRef.current.style.opacity = '1';
      sheenRef.current.style.background = `radial-gradient(120px circle at ${px.toFixed(1)}% 50%, color-mix(in srgb, var(--text) 14%, transparent), transparent 72%)`;
    }
  };

  const handleDockLeave = () => {
    mouseX.set(Infinity);
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:fixed md:bottom-5">
      <nav
        ref={navRef}
        aria-label="Primary navigation"
        onMouseMove={isTouch ? undefined : handleDockMove}
        onMouseLeave={isTouch ? undefined : handleDockLeave}
        className={`kui-glass pointer-events-auto relative flex items-center rounded-full ${
          isTouch ? 'h-[52px] gap-1.5 px-2.5' : 'h-[54px] items-end gap-2 px-3 pb-2'
        }`}
      >
        {/* Dynamic cursor-tracking liquid sheen inside the dock pill */}
        {!isTouch && (
          <div
            ref={sheenRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full opacity-0 transition-opacity duration-200"
          />
        )}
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
