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
  onToggleTheme: (origin?: { clientX?: number; clientY?: number }) => void;
  onNavigate: (route: PageRoute) => void;
}

const CONTEXT_I18N: Record<
  LangCode,
  {
    header: string;
    esc: string;
    hints: {
      me: string;
      shell: string;
      light: string;
      dark: string;
      play: string;
      url: string;
    };
    ambient: Record<AmbientMode, string>;
  }
> = {
  zh: {
    header: 'KUI LAB · 快捷菜单',
    esc: 'ESC',
    hints: {
      me: '简历',
      shell: '⌘K',
      light: '浅色',
      dark: '深灰',
      play: '游戏',
      url: '链接',
    },
    ambient: {
      grid: '网格',
      life: '生命',
      dots: '点阵',
      fluid: '流体',
    },
  },
  en: {
    header: 'KUI LAB · MENU',
    esc: 'ESC',
    hints: {
      me: 'ME',
      shell: '⌘K',
      light: 'LIGHT',
      dark: 'DARK',
      play: 'PLAY',
      url: 'URL',
    },
    ambient: {
      grid: 'GRID',
      life: 'LIFE',
      dots: 'DOTS',
      fluid: 'FLUID',
    },
  },
  ja: {
    header: 'KUI LAB · メニュー',
    esc: 'ESC',
    hints: {
      me: '履歴書',
      shell: '⌘K',
      light: '明',
      dark: '暗',
      play: '遊び',
      url: 'URL',
    },
    ambient: {
      grid: '格子',
      life: 'ライフ',
      dots: 'ドット',
      fluid: '流体',
    },
  },
  fr: {
    header: 'KUI LAB · MENU',
    esc: 'ESC',
    hints: {
      me: 'CV',
      shell: '⌘K',
      light: 'CLAIR',
      dark: 'SOMBRE',
      play: 'JEUX',
      url: 'LIEN',
    },
    ambient: {
      grid: 'GRILLE',
      life: 'VIE',
      dots: 'POINTS',
      fluid: 'FLUIDE',
    },
  },
};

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
  const loc = CONTEXT_I18N[lang];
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
      const menuW = 224;
      const menuH = 252;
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

  const ambientLabel = loc.ambient[ambientMode] || ambientMode.toUpperCase();

  const items = [
    {
      label: t.context.me,
      hint: loc.hints.me,
      icon: Sparkles,
      run: () => {
        setMenu(null);
        onAskMe();
      },
    },
    {
      label: t.context.shell,
      hint: loc.hints.shell,
      icon: Terminal,
      run: () => {
        setMenu(null);
        onOpenShell();
      },
    },
    {
      label: `${t.context.bg} · ${ambientLabel}`,
      hint: ambientLabel,
      icon: Compass,
      run: () => {
        setMenu(null);
        onCycleAmbient();
      },
    },
    {
      label: theme === 'dark' ? t.context.toLight : t.context.toDark,
      hint: theme === 'dark' ? loc.hints.light : loc.hints.dark,
      icon: theme === 'dark' ? Sun : Moon,
      run: (e: React.MouseEvent) => {
        setMenu(null);
        onToggleTheme({ clientX: e.clientX, clientY: e.clientY });
      },
    },
    {
      label: t.context.play,
      hint: loc.hints.play,
      icon: Gamepad2,
      run: () => {
        setMenu(null);
        onNavigate('lab');
      },
    },
    {
      label: copied ? t.context.copied : t.context.copy,
      hint: loc.hints.url,
      icon: copied ? Check : Copy,
      run: copyUrl,
    },
  ];

  return (
    <div
      style={{ left: menu.x, top: menu.y }}
      onClick={(e) => e.stopPropagation()}
      className="kui-glass fixed z-50 w-[224px] overflow-hidden rounded-xl border border-[var(--border-strong)] p-1.5 shadow-2xl"
    >
      <div className="font-mono-ui mb-1 flex items-center justify-between border-b border-[var(--border)] px-2.5 py-1 text-[9.5px] tracking-wider text-[var(--text-3)]">
        <span>{loc.header}</span>
        <span>{loc.esc}</span>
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
            <span className="font-mono-ui shrink-0 text-[9.5px] text-[var(--text-3)]">
              {it.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
};
