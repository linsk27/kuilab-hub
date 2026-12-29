import React, { useEffect, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Gamepad2,
  Moon,
  Sparkles,
  Sun,
  Terminal,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode, PageRoute, ThemeMode } from '../types/kui';
import type { AmbientMode } from './AmbientBackground';

interface CustomContextMenuProps {
  theme: ThemeMode;
  lang: LangCode;
  ambientMode: AmbientMode;
  onAskMe: () => void;
  onOpenShell: () => void;
  onCycleAmbient: () => void;
  onToggleTheme: () => void;
  onNavigate: (route: PageRoute) => void;
}

export const CustomContextMenu: React.FC<CustomContextMenuProps> = ({
  theme,
  lang,
  ambientMode,
  onAskMe,
  onOpenShell,
  onCycleAmbient,
  onToggleTheme,
  onNavigate,
}) => {
  const t = TRANSLATIONS[lang];
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onContext = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          Boolean(window.getSelection()?.toString()))
      ) {
        return; // Keep native menu for text editing / selection
      }
      e.preventDefault();
      const menuW = 216;
      const menuH = 248;
      const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
      const y = Math.min(e.clientY, window.innerHeight - menuH - 12);
      setMenu({ x: Math.max(12, x), y: Math.max(12, y) });
    };

    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null);
    };

    window.addEventListener('contextmenu', onContext);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('contextmenu', onContext);
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!menu) return null;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
    setMenu(null);
  };

  const items = [
    {
      label: t.context.me,
      hint: 'ME',
      icon: Sparkles,
      run: () => {
        setMenu(null);
        onAskMe();
      },
    },
    {
      label: t.context.shell,
      hint: '⌘K',
      icon: Terminal,
      run: () => {
        setMenu(null);
        onOpenShell();
      },
    },
    {
      label: `${t.context.bg} · ${ambientMode.toUpperCase()}`,
      hint: ambientMode.toUpperCase(),
      icon: Compass,
      run: () => {
        setMenu(null);
        onCycleAmbient();
      },
    },
    {
      label: theme === 'dark' ? t.context.toLight : t.context.toDark,
      hint: theme === 'dark' ? 'LIGHT' : 'DARK',
      icon: theme === 'dark' ? Sun : Moon,
      run: () => {
        setMenu(null);
        onToggleTheme();
      },
    },
    {
      label: t.context.play,
      hint: 'PLAY',
      icon: Gamepad2,
      run: () => {
        setMenu(null);
        onNavigate('lab');
      },
    },
    {
      label: copied ? t.context.copied : t.context.copy,
      hint: 'URL',
      icon: copied ? Check : Copy,
      run: copyUrl,
    },
  ];

  return (
    <div
      style={{ left: menu.x, top: menu.y }}
      onClick={(e) => e.stopPropagation()}
      className="kui-glass fixed z-50 w-[216px] overflow-hidden rounded-xl border border-[var(--border-strong)] p-1.5 shadow-2xl"
    >
      <div className="font-mono-ui mb-1 flex items-center justify-between border-b border-[var(--border)] px-2.5 py-1 text-[9.5px] tracking-wider text-[var(--text-3)]">
        <span>KUI LAB · MENU</span>
        <span>ESC</span>
      </div>
      {items.map((it) => {
        const Icon = it.icon;
        return (
          <button
            key={it.label}
            type="button"
            onClick={it.run}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{it.label}</span>
            </span>
            <span className="font-mono-ui text-[9.5px] text-[var(--text-3)]">
              {it.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
};
