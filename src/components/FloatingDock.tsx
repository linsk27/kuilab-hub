import React, { useRef } from 'react';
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
  mouseX: MotionValue<number>;
  onNavigate: (route: PageRoute) => void;
}> = ({ item, active, mouseX, onNavigate }) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const Icon = item.icon;

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds) return 999;
    return val - (bounds.x + bounds.width / 2);
  });

  // Smooth macOS-style proximity wave magnification (36px -> 50px)
  const sizeSync = useTransform(distance, [-110, 0, 110], [36, 50, 36]);
  const size = useSpring(sizeSync, { mass: 0.14, stiffness: 260, damping: 18 });

  const liftSync = useTransform(distance, [-110, 0, 110], [0, -6, 0]);
  const y = useSpring(liftSync, { mass: 0.14, stiffness: 260, damping: 18 });

  return (
    <motion.button
      ref={ref}
      type="button"
      style={{ width: size, height: size, y }}
      whileTap={{ scale: 0.92 }}
      onClick={() => onNavigate(item.id)}
      title={item.label}
      className={`group relative flex cursor-pointer items-center justify-center rounded-full transition-colors ${
        active
          ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
          : 'text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
      }`}
    >
      <Icon className="h-4 w-4" />
      <span className="font-mono-ui pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--surface-solid)] px-2 py-0.5 text-[10px] text-[var(--text)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
        {item.label}
      </span>
    </motion.button>
  );
};

const FloatingDockInner: React.FC<FloatingDockProps> = ({ route, lang, onNavigate }) => {
  const mouseX = useMotionValue(Infinity);
  const t = TRANSLATIONS[lang];
  const localizedItems: DockItemSpec[] = [
    { id: 'home', match: ['home'], label: t.dock.home, icon: Sparkles },
    { id: 'sites', match: ['sites'], label: t.dock.sites, icon: Globe },
    { id: 'projects', match: ['projects', 'writing'], label: t.dock.work, icon: Briefcase },
    { id: 'lab', match: ['lab'], label: t.dock.play, icon: Gamepad2 },
    { id: 'about', match: ['about'], label: t.dock.about, icon: User },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <nav
        aria-label="Primary navigation"
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className="kui-glass pointer-events-auto flex h-[50px] items-end gap-1.5 rounded-full px-2.5 pb-1.5"
      >
        {localizedItems.map((item) => (
          <MagneticDockButton
            key={item.id}
            item={item}
            active={item.match.includes(route)}
            mouseX={mouseX}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
    </div>
  );
};

export const FloatingDock = React.memo(FloatingDockInner);
