import React, { useEffect, useState } from 'react';

interface KeySpec {
  code: string;
  key: string;
  sub: string;
  title: string;
  category: string;
  level: number;
  project: string;
  wide?: string;
}

const KEY_ROWS: KeySpec[][] = [
  [
    { code: 'Escape', key: 'ESC', sub: 'RESET', title: 'Reset View', category: 'SYSTEM', level: 100, project: 'KuiLab Core' },
    { code: 'KeyQ', key: 'Q', sub: 'LLM', title: 'Large Language Models', category: 'AI CORE', level: 95, project: 'KUI Agent / SSE' },
    { code: 'KeyW', key: 'W', sub: 'AGT', title: 'Multi-Agent Systems', category: 'AI CORE', level: 94, project: 'Skill Hub / Codex' },
    { code: 'KeyE', key: 'E', sub: 'RAG', title: 'RAG & Vector Search', category: 'AI CORE', level: 90, project: '面试边注知识库' },
    { code: 'KeyR', key: 'R', sub: 'MCP', title: 'Model Context Protocol', category: 'AI CORE', level: 92, project: 'Tool Orchestration' },
    { code: 'KeyT', key: 'T', sub: 'PRM', title: 'Prompt Engineering', category: 'AI CORE', level: 96, project: 'System Eval' },
    { code: 'KeyY', key: 'Y', sub: 'EVL', title: 'Agent Evaluation', category: 'AI CORE', level: 86, project: 'Benchmark Suite' },
    { code: 'KeyU', key: 'U', sub: 'GEN', title: 'Generative UI', category: 'FRONTEND', level: 93, project: 'KUI Core SPA' },
    { code: 'KeyI', key: 'I', sub: 'SSE', title: 'Token Streaming', category: 'RUNTIME', level: 91, project: 'Edge API' },
  ],
  [
    { code: 'KeyA', key: 'A', sub: 'RCT', title: 'React 19', category: 'FRONTEND', level: 95, project: 'KuiLab / Signal Atlas' },
    { code: 'KeyS', key: 'S', sub: 'TS', title: 'TypeScript', category: 'LANGUAGE', level: 95, project: 'Fullstack Apps' },
    { code: 'KeyD', key: 'D', sub: 'NXT', title: 'Next.js / Vite', category: 'FRAMEWORK', level: 92, project: 'Web Builds' },
    { code: 'KeyF', key: 'F', sub: 'TW', title: 'Tailwind CSS v4', category: 'DESIGN', level: 94, project: 'Design Systems' },
    { code: 'KeyG', key: 'G', sub: '3D', title: 'Canvas & WebGL', category: 'GRAPHICS', level: 88, project: 'Neural Point Cloud' },
    { code: 'KeyH', key: 'H', sub: 'HUG', title: 'Hugo Extended', category: 'PUBLISHING', level: 90, project: 'GBlog 站群' },
    { code: 'KeyJ', key: 'J', sub: 'PY', title: 'Python', category: 'LANGUAGE', level: 91, project: 'AI Pipelines' },
    { code: 'KeyK', key: 'K', sub: 'NOD', title: 'Node.js / Edge', category: 'BACKEND', level: 92, project: 'Vercel Functions' },
    { code: 'KeyL', key: 'L', sub: 'SQL', title: 'Postgres / SQLite', category: 'DATA', level: 85, project: '大肥鱼账本' },
  ],
  [
    { code: 'KeyZ', key: 'Z', sub: 'GIT', title: 'Git & Actions', category: 'DEVOPS', level: 93, project: 'CI/CD Auto Deploy' },
    { code: 'KeyX', key: 'X', sub: 'DCK', title: 'Docker & Linux', category: 'INFRA', level: 84, project: 'Self-Hosted' },
    { code: 'KeyC', key: 'C', sub: 'CLI', title: 'CLI Tooling', category: 'TOOLS', level: 90, project: 'Automation' },
    { code: 'Space', key: 'SPACE · KUI-65', sub: 'PULSE', title: 'KUI-65 Tactile Deck', category: 'HARDWARE UI', level: 98, project: 'Direct Keyboard Input', wide: 'col-span-4' },
    { code: 'KeyV', key: 'V', sub: 'API', title: 'OpenAI / Claude SDK', category: 'AI CORE', level: 94, project: 'Multi-Provider' },
    { code: 'Enter', key: 'ENTER', sub: 'RUN', title: 'Deploy Production', category: 'SHIP', level: 99, project: 'kuilab.cn' },
  ],
];

const ALL_KEYS = KEY_ROWS.flat();

export const MechanicalKeyboard: React.FC = () => {
  const [selected, setSelected] = useState<KeySpec>(ALL_KEYS[1]);
  const [pressed, setPressed] = useState<Set<string>>(() => new Set());
  const [hits, setHits] = useState(0);
  const [recentKeys, setRecentKeys] = useState<string[]>(['Q', 'W', 'E']);

  const triggerKey = (spec: KeySpec) => {
    setSelected(spec);
    setHits((n) => n + 1);
    setRecentKeys((prev) => [...prev.slice(-7), spec.key.split(' ')[0]]);
    setPressed((prev) => {
      const next = new Set(prev);
      next.add(spec.code);
      return next;
    });
    window.setTimeout(() => {
      setPressed((prev) => {
        const next = new Set(prev);
        next.delete(spec.code);
        return next;
      });
    }, 140);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const spec = ALL_KEYS.find((k) => k.code === e.code);
      if (!spec) return;
      if (e.code === 'Space') e.preventDefault();
      setSelected(spec);
      setHits((n) => n + 1);
      setRecentKeys((prev) => [...prev.slice(-7), spec.key.split(' ')[0]]);
      setPressed((prev) => {
        if (prev.has(spec.code)) return prev;
        const next = new Set(prev);
        next.add(spec.code);
        return next;
      });
    };

    const onUp = (e: KeyboardEvent) => {
      setPressed((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  return (
    <div className="kui-panel rounded-2xl p-5 sm:p-6">
      {/* Top OLED Telemetry Display */}
      <div className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-solid)] p-4 sm:grid-cols-12 sm:items-center">
        <div className="sm:col-span-6">
          <div className="font-mono-ui flex items-center gap-2 text-[11px] text-[var(--text-3)]">
            <span>{selected.category}</span>
            <span>·</span>
            <span>KEY [{selected.key.split(' ')[0]}]</span>
          </div>
          <div className="mt-1 text-lg font-semibold text-[var(--text)]">
            {selected.title}
          </div>
          <div className="font-mono-ui mt-1 text-xs text-[var(--text-2)]">
            {selected.project}
          </div>
        </div>

        <div className="sm:col-span-4">
          <div className="font-mono-ui flex items-center justify-between text-[11px] text-[var(--text-2)]">
            <span>PROFICIENCY</span>
            <span>{selected.level}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg)]">
            <div
              className="h-full rounded-full bg-[var(--text)] transition-all duration-300"
              style={{ width: `${selected.level}%` }}
            />
          </div>
          <div className="font-mono-ui mt-2 flex items-center gap-1 overflow-hidden text-[10px] text-[var(--text-3)]">
            {recentKeys.map((k, idx) => (
              <span
                key={`${k}-${idx}`}
                className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[var(--text-2)]"
              >
                {k}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 sm:col-span-2 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <span className="font-mono-ui text-[10px] text-[var(--text-3)]">ACTUATIONS</span>
          <span className="font-mono-ui text-2xl font-bold tabular-nums text-[var(--text)]">
            {String(hits).padStart(3, '0')}
          </span>
        </div>
      </div>

      {/* Isometric 3D Sculpted Mechanical Keyboard Chassis */}
      <div className="overflow-x-auto pb-3 pt-2">
        <div
          className="mx-auto min-w-[660px] max-w-[780px] rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg)] p-4 shadow-xl"
          style={{
            transform: 'perspective(1100px) rotateX(14deg)',
            transformStyle: 'preserve-3d',
          }}
        >
          <div className="space-y-2.5">
            {KEY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-9 gap-2">
                {row.map((spec) => {
                  const isDown = pressed.has(spec.code);
                  const isSelected = selected.code === spec.code;
                  return (
                    <button
                      key={spec.code}
                      type="button"
                      onPointerDown={() => triggerKey(spec)}
                      onMouseEnter={() => setSelected(spec)}
                      className={`group relative flex h-16 cursor-pointer select-none flex-col justify-between rounded-xl border p-2 text-left transition-transform duration-75 ${
                        spec.wide ?? ''
                      } ${
                        isSelected
                          ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                          : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
                      }`}
                      style={{
                        transform: isDown ? 'translateY(5px)' : 'translateY(0px)',
                        boxShadow: isDown
                          ? '0 1px 0 0 var(--border-strong)'
                          : '0 6px 0 0 var(--border-strong), 0 10px 16px -6px rgba(0,0,0,0.35)',
                      }}
                    >
                      <span className="font-mono-ui text-[11px] font-bold leading-none">
                        {spec.key}
                      </span>
                      <span className="font-mono-ui self-end text-[9.5px] opacity-70">
                        {spec.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="font-mono-ui mt-3 flex items-center justify-between text-[11px] text-[var(--text-3)]">
        <span>CLICK KEYCAPS OR TYPE ON YOUR PHYSICAL KEYBOARD</span>
        <span>KUI-65 · 9×3 MATRIX</span>
      </div>
    </div>
  );
};
