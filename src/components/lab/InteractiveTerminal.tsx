import React, { useEffect, useRef, useState } from 'react';
import { LIVE_SITES, PROFILE, PROJECTS } from '../../data/knowledge';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode, PageRoute } from '../../types/kui';

interface TerminalLine {
  id: number;
  kind: 'cmd' | 'out' | 'muted';
  text: string;
}

const KNOWN_COMMANDS = [
  'help',
  'neofetch',
  'whoami',
  'ls',
  'projects',
  'sites',
  'github',
  'theme',
  'open',
  'clear',
];

const QUICK_CMDS = ['neofetch', 'github', 'projects', 'sites', 'whoami', 'theme', 'help'];

const NEOFETCH_ART = [
  '  ██╗  ██╗██╗   ██╗██╗    404_@林达 (Linda)',
  '  ██║ ██╔╝██║   ██║██║    ─────────────────────────',
  '  █████╔╝ ██║   ██║██║    OS:      KUI-OS v2.6 (Web)',
  '  ██╔═██╗ ██║   ██║██║    Role:    AI Product / Agent Eng',
  '  ██║  ██╗╚██████╔╝██║    Stack:   LLM · Agent · React · TS',
  '  ╚═╝  ╚═╝ ╚═════╝ ╚═╝    Sites:   gblog · 面试边注 · 账本 · Atlas',
].join('\n');

interface InteractiveTerminalProps {
  lang?: LangCode;
  onNavigate: (route: PageRoute) => void;
  onToggleTheme: () => void;
  onAsk: (prompt: string) => void;
}

export const InteractiveTerminal: React.FC<InteractiveTerminalProps> = ({
  lang = 'zh',
  onNavigate,
  onToggleTheme,
  onAsk,
}) => {
  const placeholder = TRANSLATIONS[lang].palette.shellPlaceholder;
  const [lines, setLines] = useState<TerminalLine[]>([
    { id: 1, kind: 'out', text: NEOFETCH_ART },
    { id: 2, kind: 'muted', text: 'Type `help` or click a command below. Tab autocompletes.' },
  ]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const nextId = useRef(3);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  const push = (kind: TerminalLine['kind'], text: string) => {
    setLines((prev) => [...prev, { id: nextId.current++, kind, text }]);
  };

  const runCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    push('cmd', `visitor@kuilab:~$ ${trimmed}`);
    setHistory((h) => [trimmed, ...h.slice(0, 29)]);
    setHistIdx(-1);

    const [cmd, ...rest] = trimmed.split(/\s+/);
    const arg = rest.join(' ');
    const lower = cmd.toLowerCase();

    if (lower === 'clear') {
      setLines([]);
      return;
    }

    if (lower === 'help') {
      push(
        'out',
        [
          'help              列出全部可用命令',
          'neofetch          显示 KUI-OS 系统信息',
          'whoami            查看站主档案与联系方式',
          'ls                查看站内可跳转路由',
          'projects          列出全部代表项目',
          'sites             列出全部独立上线站点',
          'github            实时拉取 @linsk27 GitHub 遥测',
          'open <route>      跳转页面 (home/sites/projects/writing/about)',
          'ask <question>    直接唤醒首页 KUI Agent 回答问题',
          'theme             切换纯白 / 深灰主题',
          'clear             清屏',
        ].join('\n')
      );
      return;
    }

    if (lower === 'neofetch') {
      push('out', NEOFETCH_ART);
      return;
    }

    if (lower === 'whoami') {
      push(
        'out',
        `${PROFILE.handle} (${PROFILE.alias})\nRole:   ${PROFILE.role}\nGitHub: ${PROFILE.github}\nBlog:   ${PROFILE.blog}\nWeChat: ${PROFILE.wechat}`
      );
      return;
    }

    if (lower === 'ls') {
      push('out', 'home/   sites/   projects/   writing/   lab/   about/');
      return;
    }

    if (lower === 'projects') {
      push(
        'out',
        PROJECTS.map(
          (p, i) => `${String(i + 1).padStart(2, '0')}  ${p.name.padEnd(14, ' ')}  [${p.category}]  ${p.url}`
        ).join('\n')
      );
      return;
    }

    if (lower === 'sites') {
      push(
        'out',
        LIVE_SITES.map((s) => `● ${s.name.padEnd(12, ' ')}  [${s.tag}]  ${s.url}`).join('\n')
      );
      return;
    }

    if (lower === 'theme') {
      onToggleTheme();
      push('out', 'Theme toggled (Light ↔ Deep Charcoal Gray).');
      return;
    }

    if (lower === 'open') {
      const target = arg.toLowerCase() as PageRoute;
      if (['home', 'sites', 'projects', 'writing', 'lab', 'about'].includes(target)) {
        push('out', `Navigating to #/${target === 'home' ? '' : target} ...`);
        onNavigate(target);
      } else {
        push('muted', 'Usage: open <home|sites|projects|writing|lab|about>');
      }
      return;
    }

    if (lower === 'ask') {
      if (!arg) {
        push('muted', 'Usage: ask <your question>');
        return;
      }
      push('out', `Dispatching to KUI Agent: "${arg}" ...`);
      onAsk(arg);
      return;
    }

    if (lower === 'github') {
      push('muted', 'Fetching /api/github telemetry...');
      try {
        const res = await fetch('/api/github');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        const langs = (d.languages || [])
          .map((l: { name: string; pct: number }) => `${l.name} ${l.pct}%`)
          .join(' · ');
        push(
          'out',
          `@${d.username}  |  Repos: ${d.publicRepos}  |  Stars: ★${d.totalStars}  |  Followers: ${d.followers}\nLanguages: ${langs}`
        );
      } catch {
        push('muted', 'Unable to fetch GitHub telemetry right now.');
      }
      return;
    }

    push('muted', `command not found: ${cmd}. Type \`help\` for available commands.`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const v = input.trim().toLowerCase();
      if (!v) return;
      const match = KNOWN_COMMANDS.find((c) => c.startsWith(v));
      if (match) setInput(match);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const next = Math.min(history.length - 1, histIdx + 1);
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput('');
      } else {
        const next = histIdx - 1;
        setHistIdx(next);
        setInput(history[next]);
      }
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="kui-panel flex h-[470px] flex-col overflow-hidden rounded-2xl"
    >
      {/* Terminal Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-solid)] px-4 py-2.5">
        <div className="font-mono-ui flex items-center gap-2 text-xs text-[var(--text)]">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--text)] opacity-85" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--text)] opacity-45" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--text)] opacity-25" />
          <span className="ml-2">visitor@kuilab: ~</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_CMDS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                runCommand(c);
              }}
              className="font-mono-ui cursor-pointer rounded-md border border-[var(--border)] px-2 py-0.5 text-[10.5px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Output */}
      <div
        ref={scrollRef}
        className="font-mono-ui flex-1 space-y-2.5 overflow-y-auto bg-[var(--bg)] p-4 text-xs leading-relaxed"
      >
        {lines.map((line) => (
          <pre
            key={line.id}
            className={`whitespace-pre-wrap break-words font-mono ${
              line.kind === 'cmd'
                ? 'font-semibold text-[var(--text)]'
                : line.kind === 'muted'
                  ? 'text-[var(--text-3)]'
                  : 'text-[var(--text-2)]'
            }`}
          >
            {line.text}
          </pre>
        ))}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = input;
          setInput('');
          runCommand(val);
        }}
        className="font-mono-ui flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface-solid)] px-4 py-3 text-xs"
      >
        <span className="shrink-0 font-semibold text-[var(--text)]">visitor@kuilab:~$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full bg-transparent text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none"
          autoComplete="off"
          spellCheck={false}
        />
      </form>
    </div>
  );
};
