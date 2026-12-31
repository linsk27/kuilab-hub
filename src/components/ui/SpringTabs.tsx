import React from 'react';
import { motion } from 'framer-motion';
import { hapticTick } from '../../utils/haptics';

export interface SpringTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}

interface SpringTabsProps<T extends string> {
  layoutId: string;
  items: SpringTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  size?: 'sm' | 'md';
}

/**
 * Shared-layout mercury-sliding pill tab bar (Motion Primitives / Animate UI style).
 */
export function SpringTabs<T extends string>({
  layoutId,
  items,
  activeId,
  onChange,
  size = 'sm',
}: SpringTabsProps<T>) {
  return (
    <div className="no-scrollbar inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
      {items.map((item) => {
        const active = item.id === activeId;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              hapticTick(6);
              onChange(item.id);
            }}
            className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-all active:scale-[0.97] ${
              size === 'md' ? 'px-3.5 py-1.5 text-sm font-semibold' : 'px-3 py-1 text-xs'
            } ${active ? 'text-[var(--invert-text)]' : 'text-[var(--text-2)] hover:text-[var(--text)]'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[var(--invert-bg)] shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {Icon && <Icon className="h-3.5 w-3.5" />}
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
