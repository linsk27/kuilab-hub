import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LIVE_SITES, PROFILE, PROJECTS } from '../../data/knowledge';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode, PageRoute } from '../../types/kui';
import { sfx } from '../../utils/sfx';

interface TerminalLine {
  id: number;
  kind: 'cmd' | 'out' | 'muted' | 'accent';
  text: string;
}

const KNOWN_COMMANDS = [
  'help',
  'status',
  'matrix',
  'sync',
  'pat',
  'wave',
  'twirl',
  'gravity',
  'skyline',
  'github',
  'projects',
  'sites',
  'whoami',
  'theme',
  'open',
  'ask',
  'roll',
  'clear',
];

const SHELL_COPY: Record<
  LangCode,
  {
    welcome: string;
    footerHint: string;
    helpBody: string;
    notFound: (cmd: string) => string;
  }
> = {
  zh: {
    welcome: 'KUI-OS 交互终端已就绪 · 输入命令直接驱动全站（支持 Tab 补全 / ↑↓ 历史）',
    footerHint: '试试输入: matrix · sync · gravity · pat · skyline · status · help',
    helpBody: [
      '── 交互视觉与彩蛋 ─────────────────────────',
      'matrix            终端内启动 4 秒黑客帝国代码雨',
      'sync              运行动态进度条同步站内实时遥测',
      'gravity           开启 6 秒全站零重力失重漂浮',
      'pat / wave / twirl 远程摸头、挥手或 360° 转圈互动小葵',
      'theme             从坐标触发圆形波纹昼夜切换',
      '── 信息与导航 ─────────────────────────────',
      'status            查看 KUI-OS 运行态与实时系统指标',
      'github / skyline  查看 GitHub 数据或直达 3D 贡献天际线',
      'projects / sites  列出项目或站群  ·  open <route> 跳转',
      'ask <问题>        直接向小葵 AI 提问  ·  roll 掷骰子',
      'clear             清屏',
    ].join('\n'),
    notFound: (c) => `未找到命令 "${c}" — 输入 help 查看全部玩法。`,
  },
  en: {
    welcome: 'KUI-OS interactive shell ready · Type commands to drive the live site (Tab / ↑↓)',
    footerHint: 'Try typing: matrix · sync · gravity · pat · skyline · status · help',
    helpBody: [
      '── Interactive Visuals & Easter Eggs ──────',
      'matrix            Launch a 4s live Matrix rain canvas',
      'sync              Run animated live telemetry sync bar',
      'gravity           Enable 6s site-wide zero-gravity drift',
      'pat / wave / twirl Remotely headpat, wave, or spin Kui-chan',
      'theme             Trigger circular ripple theme switch',
      '── Navigation & Telemetry ─────────────────',
      'status            Show live KUI-OS runtime metrics',
      'github / skyline  Fetch GitHub telemetry or jump to 3D Skyline',
      'projects / sites  List builds  ·  open <route> navigate',
      'ask <question>    Ask Kui-chan AI directly  ·  roll dice',
      'clear             Clear terminal',
    ].join('\n'),
    notFound: (c) => `command not found: "${c}" — type help to explore.`,
  },
  ja: {
    welcome: 'KUI-OS 対話シェル起動完了 · コマンドでサイトを直接操作できます (Tab 補完)',
    footerHint: '試してみよう: matrix · sync · gravity · pat · skyline · status · help',
    helpBody: [
      'matrix            4秒間のマトリックスコード雨を起動',
      'sync              進捗バー付きリアルタイム同期を実行',
      'gravity           6秒間の無重力フローティング演出',
      'pat / wave / twirl 小葵をなでなで・手を振る・360°回転',
      'skyline / github  3D GitHub スカイラインへ移動 / 統計取得',
      'status / whoami   システム状態・プロフィール表示',
      'theme / ask <質問> テーマ波紋切替 / AI に直接質問',
      'clear             画面クリア',
    ].join('\n'),
    notFound: (c) => `コマンドが見つかりません: "${c}"（help で一覧表示）`,
  },
  fr: {
    welcome: 'Shell interactif KUI-OS prêt · Tapez des commandes pour piloter le site (Tab)',
    footerHint: 'Essayez : matrix · sync · gravity · pat · skyline · status · help',
    helpBody: [
      'matrix            Pluie de code Matrix en direct (4s)',
      'sync              Barre de synchronisation télémétrie animée',
      'gravity           Mode apesanteur global (6s)',
      'pat / wave / twirl Caresser, saluer ou faire pivoter Kui-chan',
      'skyline / github  Ouvrir la Skyline 3D GitHub / stats',
      'status / whoami   État système et profil',
      'theme / ask <q>   Basculer thème / interroger l’IA',
      'clear             Effacer le terminal',
    ].join('\n'),
    notFound: (c) => `commande introuvable : "${c}" (tapez help).`,
  },
};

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
  const copy = SHELL_COPY[lang];
  const placeholder = TRANSLATIONS[lang].palette.shellPlaceholder;
  const [lines, setLines] = useState<TerminalLine[]>([
    { id: 1, kind: 'accent', text: 'KUI-OS v3.0 · INTERACTIVE KERNEL' },
    { id: 2, kind: 'muted', text: copy.welcome },
  ]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [matrixActive, setMatrixActive] = useState(false);

  const nextId = useRef(3);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const matrixCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  // Real-time interactive Matrix Rain canvas inside the terminal when `matrix` is run
  useEffect(() => {
    if (!matrixActive) return;
    const canvas = matrixCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = canvas.clientWidth || 560);
    const h = (canvas.height = canvas.clientHeight || 360);
    const fontSize = 13;
    const cols = Math.floor(w / fontSize);
    const drops = Array.from({ length: cols }, () => Math.floor(Math.random() * -20));
    const chars = 'KUILAB01アイウエオカキクケコ∑∆Ωλ';

    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = window.requestAnimationFrame(draw);
      if (now - last < 45) return;
      last = now;
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      ctx.fillStyle = isDark ? 'rgba(54, 57, 64, 0.18)' : 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        const y = drops[i] * fontSize;
        ctx.fillStyle =
          Math.random() > 0.86
            ? '#f5b951'
            : isDark
              ? 'rgba(232, 238, 250, 0.78)'
              : 'rgba(20, 22, 28, 0.72)';
        ctx.fillText(ch, i * fontSize, y);
        if (y > h && Math.random() > 0.96) drops[i] = 0;
        drops[i] += 1;
      }
    };

    raf = window.requestAnimationFrame(draw);
    const stopTimer = window.setTimeout(() => setMatrixActive(false), 4200);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(stopTimer);
    };
  }, [matrixActive]);

  // Fish-shell inline ghost autocomplete suggestion
  const ghostSuggestion = useMemo(() => {
    const v = input.trim().toLowerCase();
    if (!v || v.includes(' ')) return '';
    const match = KNOWN_COMMANDS.find((c) => c.startsWith(v) && c !== v);
    return match ? match.slice(v.length) : '';
  }, [input]);

  const push = (kind: TerminalLine['kind'], text: string) => {
    const id = nextId.current++;
    setLines((prev) => [...prev, { id, kind, text }]);
    return id;
  };

  const updateLine = (id: number, text: string, kind?: TerminalLine['kind']) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, text, kind: kind ?? l.kind } : l))
    );
  };

  const runCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    sfx.tick(640, 0.018);
    push('cmd', `visitor@kuilab ~ % ${trimmed}`);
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
      push('out', copy.helpBody);
      return;
    }

    if (lower === 'matrix') {
      sfx.foleyGravity(true);
      setMatrixActive(true);
      push('accent', 'Matrix stream active for 4.2s (press any key to continue)...');
      return;
    }

    if (lower === 'sync' || lower === 'build') {
      const id = push('muted', '[░░░░░░░░░░]   0%  Probing KuiLab subsystems...');
      const stages = [
        { pct: 28, bar: '███░░░░░░░', msg: 'Syncing 52-bone 3D skeletal rig...' },
        { pct: 64, bar: '██████░░░░', msg: 'Pulling @linsk27 live GitHub skyline...' },
        { pct: 92, bar: '█████████░', msg: 'Calibrating Foley Web Audio synth...' },
        { pct: 100, bar: '██████████', msg: 'All systems nominal · 60 FPS WebGL ready ✓' },
      ];
      for (const s of stages) {
        await new Promise((r) => window.setTimeout(r, 240));
        sfx.tick(600 + s.pct * 3, 0.016);
        updateLine(
          id,
          `[${s.bar}] ${String(s.pct).padStart(3, ' ')}%  ${s.msg}`,
          s.pct === 100 ? 'accent' : 'out'
        );
      }
      return;
    }

    if (lower === 'status' || lower === 'neofetch') {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      push(
        'out',
        [
          `HOST      ${PROFILE.handle} (${PROFILE.alias})`,
          `KERNEL    KUI-OS v3.0 · React 19 + Three.js r188`,
          `THEME     ${isDark ? 'Deep Graphite (#363940)' : 'Pure White (#FFFFFF)'}  ·  LOCAL ${nowStr}`,
          `MASCOT    Xiaokui 3D Rigged (52 bones · Raycast active)`,
          `SITES     ${
            lang === 'zh'
              ? 'gblog · 面试边注 · 大肥鱼账本 · Signal Atlas'
              : lang === 'ja'
                ? 'gblog · 面接辺注 · 大肥魚家計簿 · Signal Atlas'
                : 'gblog · Interview Margin · Dafeiyu Ledger · Signal Atlas'
          }`,
        ].join('\n')
      );
      return;
    }

    if (lower === 'whoami') {
      const roleText =
        lang === 'zh'
          ? PROFILE.role
          : lang === 'ja'
            ? 'AI アプリケーション & フルスタックエンジニア'
            : lang === 'fr'
              ? 'Ingénieur Full-Stack & Applications IA'
              : 'AI Application & Full-Stack Engineer';
      push(
        'out',
        `${PROFILE.handle} (${PROFILE.alias})\nRole:   ${roleText}\nGitHub: ${PROFILE.github}\nBlog:   ${PROFILE.blog}\nWeChat: ${PROFILE.wechat}`
      );
      return;
    }

    if (lower === 'roll' || lower === 'dice') {
      const n = 1 + Math.floor(Math.random() * 6);
      sfx.foleyTickle();
      push('accent', `🎲 Rolled: [ ${n} ]`);
      return;
    }

    if (lower === 'projects') {
      push(
        'out',
        PROJECTS.map(
          (p, i) => `${String(i + 1).padStart(2, '0')}  ${p.name.padEnd(14, ' ')}  [${p.category}]`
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
      push('accent', 'Circular View-Transition ripple dispatched ✓');
      return;
    }

    if (lower === 'skyline') {
      push('accent', 'Opening 3D GitHub Contribution Skyline...');
      onNavigate('projects');
      return;
    }

    if (lower === 'pat' || lower === 'wave' || lower === 'twirl' || lower === 'tickle') {
      push('accent', `Triggering 3D skeletal gesture [${lower}] on Kui-chan...`);
      onNavigate('home');
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('kui:mascot-cmd', { detail: lower }));
      }, 260);
      return;
    }

    if (lower === 'gravity') {
      push('accent', 'Zero-G field engaged for 6 seconds 🚀');
      window.dispatchEvent(new CustomEvent('kui:gravity'));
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
      push('accent', `Routing to Kui-chan AI: "${arg}" ...`);
      onAsk(arg);
      return;
    }

    if (lower === 'github') {
      const id = push('muted', 'Fetching live @linsk27 telemetry...');
      try {
        const res = await fetch('/api/github');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        const langs = (d.languages || [])
          .map((l: { name: string; pct: number }) => `${l.name} ${l.pct}%`)
          .join(' · ');
        updateLine(
          id,
          `@${d.username}  |  Repos: ${d.publicRepos}  |  Stars: ★${d.totalStars}  |  Followers: ${d.followers}\nLanguages: ${langs}`,
          'out'
        );
      } catch {
        updateLine(id, 'Unable to fetch GitHub telemetry right now.', 'muted');
      }
      return;
    }

    push('muted', copy.notFound(cmd));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Tab' || e.key === 'ArrowRight') && ghostSuggestion) {
      e.preventDefault();
      sfx.tick(760, 0.012);
      setInput((prev) => prev.trim() + ghostSuggestion);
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
      className="kui-panel relative flex h-[410px] flex-col overflow-hidden rounded-2xl"
    >
      {/* Ultra-Minimal Terminal Header (no cluttered button toolbar) */}
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-solid)] px-4 py-2">
        <div className="font-mono-ui flex items-center gap-2 text-[11px] text-[var(--text-2)]">
          <span className="h-2 w-2 rounded-full bg-emerald-500/80" />
          <span>visitor@kuilab ~ %</span>
        </div>
        <span className="font-mono-ui text-[10px] tracking-wider text-[var(--text-3)]">
          {lang === 'zh'
            ? 'TAB 补全 · ↑↓ 历史'
            : lang === 'ja'
              ? 'TAB 補完 · ↑↓ 履歴'
              : lang === 'fr'
                ? 'TAB · ↑↓ Historique'
                : 'TAB · ↑↓ History'}
        </span>
      </div>

      {/* Scrollable Output + Live Matrix Rain Overlay */}
      <div className="relative flex-1 overflow-hidden bg-[var(--bg)]">
        <div
          ref={scrollRef}
          className="font-mono-ui h-full space-y-2 overflow-y-auto p-4 text-xs leading-relaxed"
        >
          {lines.map((line) => (
            <pre
              key={line.id}
              className={`whitespace-pre-wrap break-words font-mono ${
                line.kind === 'cmd'
                  ? 'font-semibold text-[var(--text)]'
                  : line.kind === 'accent'
                    ? 'text-amber-500 dark:text-amber-300'
                    : line.kind === 'muted'
                      ? 'text-[var(--text-3)]'
                      : 'text-[var(--text-2)]'
              }`}
            >
              {line.text}
            </pre>
          ))}
        </div>

        {matrixActive && (
          <canvas
            ref={matrixCanvasRef}
            onClick={() => setMatrixActive(false)}
            className="absolute inset-0 h-full w-full cursor-pointer"
          />
        )}
      </div>

      {/* Live Inline Ghost-Autocomplete Prompt */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = input;
          setInput('');
          void runCommand(val);
        }}
        className="border-t border-[var(--border)] bg-[var(--surface-solid)]/80 px-4 py-2.5"
      >
        <div className="font-mono-ui relative flex items-center gap-2 text-xs">
          <span className="shrink-0 font-semibold text-[var(--text)]">❯</span>
          <div className="relative flex-1">
            {/* Ghost autosuggestion mirror layer */}
            {ghostSuggestion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center whitespace-pre text-xs"
              >
                <span className="invisible">{input}</span>
                <span className="text-[var(--text-3)] opacity-65">{ghostSuggestion}</span>
              </div>
            )}
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              className="relative w-full bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none"
            />
          </div>
        </div>
        <div className="font-mono-ui mt-1.5 text-[10px] text-[var(--text-3)]">
          {copy.footerHint}
        </div>
      </form>
    </div>
  );
};
