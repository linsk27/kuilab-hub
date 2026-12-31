import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Search, Terminal, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode, PageRoute } from '../types/kui';
import { InteractiveTerminal } from './lab/InteractiveTerminal';

interface CommandPaletteProps {
  open: boolean;
  initialMode?: 'quick' | 'shell';
  lang: LangCode;
  onClose: () => void;
  onAsk: (prompt: string) => void;
  onNavigate: (route: PageRoute) => void;
  onToggleTheme: () => void;
  onCycleAmbient: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  initialMode = 'quick',
  lang,
  onClose,
  onAsk,
  onNavigate,
  onToggleTheme,
  onCycleAmbient,
}) => {
  const t = TRANSLATIONS[lang].palette;
  const commands = [
    { label: t.commands.work, action: 'nav', value: 'writing' },
    { label: t.commands.sites, action: 'nav', value: 'sites' },
    { label: t.commands.play, action: 'nav', value: 'lab' },
    { label: t.commands.about, action: 'nav', value: 'about' },
    { label: t.commands.github, action: 'ask', value: t.commands.githubPrompt },
    { label: t.commands.ambient, action: 'ambient', value: '' },
    { label: t.commands.theme, action: 'theme', value: '' },
  ] as const;
  const [mode, setMode] = useState<'quick' | 'shell'>(initialMode);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setQuery('');
      if (initialMode === 'quick') {
        window.setTimeout(() => inputRef.current?.focus(), 40);
      }
    }
  }, [open, initialMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    if (
      lower === 'pat' ||
      lower === 'wave' ||
      lower === 'twirl' ||
      lower === 'tickle' ||
      lower === 'run' ||
      lower === 'jump' ||
      lower === 'lay' ||
      lower === 'excited' ||
      lower === 'talk' ||
      lower === 'sit'
    ) {
      onNavigate('home');
      onClose();
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('kui:mascot-cmd', { detail: lower }));
      }, 240);
      return;
    }
    if (lower === 'gravity') {
      onClose();
      window.dispatchEvent(new CustomEvent('kui:gravity'));
      return;
    }
    if (lower === 'skyline') {
      onNavigate('projects');
      onClose();
      return;
    }
    onAsk(q);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[11vh] backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className={`kui-glass w-full overflow-hidden rounded-2xl border border-[var(--border-strong)] ${
              mode === 'shell' ? 'max-w-2xl' : 'max-w-lg'
            }`}
          >
            {/* Mode Switcher Bar: Quick Palette vs Live UNIX Shell */}
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMode('quick')}
                  className={`font-mono-ui inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    mode === 'quick'
                      ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'text-[var(--text-2)] hover:text-[var(--text)]'
                  }`}
                >
                  <Search className="h-3 w-3" />
                  Quick
                </button>
                <button
                  type="button"
                  onClick={() => setMode('shell')}
                  className={`font-mono-ui inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    mode === 'shell'
                      ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'text-[var(--text-2)] hover:text-[var(--text)]'
                  }`}
                >
                  <Terminal className="h-3 w-3" />
                  Shell &gt;_
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-md p-1 text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                aria-label="Close command palette"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {mode === 'quick' ? (
              <>
                <form
                  onSubmit={submit}
                  className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3"
                >
                  <Search className="h-4 w-4 text-[var(--text-3)]" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.placeholder}
                    className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none"
                  />
                </form>

                <div className="space-y-1 p-2.5">
                  {query.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        onAsk(query.trim());
                        onClose();
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-[var(--invert-bg)] px-3.5 py-2.5 text-left text-xs font-medium text-[var(--invert-text)]"
                    >
                      <span>{t.askPrefix}: “{query.trim()}”</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {commands.map((cmd) => (
                    <button
                      key={cmd.label}
                      type="button"
                      onClick={() => {
                        if (cmd.action === 'ask') onAsk(cmd.value);
                        else if (cmd.action === 'nav') onNavigate(cmd.value as PageRoute);
                        else if (cmd.action === 'ambient') onCycleAmbient();
                        else onToggleTheme();
                        onClose();
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2 text-left text-xs text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    >
                      <span>{cmd.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 opacity-45" />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-2">
                <InteractiveTerminal
                  lang={lang}
                  onNavigate={(r) => {
                    onNavigate(r);
                    onClose();
                  }}
                  onToggleTheme={onToggleTheme}
                  onAsk={(p) => {
                    onAsk(p);
                    onClose();
                  }}
                />
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
