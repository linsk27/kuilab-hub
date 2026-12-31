import React, { useEffect, useRef, useState } from 'react';
import { Orbit, RotateCcw } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode } from '../../types/kui';

interface BadgeBody {
  id: number;
  label: string;
  inverted: boolean;
  w: number;
  h: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
}

function getLabels(lang: LangCode) {
  return [
    { text: 'AI Agent', inverted: true },
    { text: 'LLM / RAG', inverted: false },
    { text: 'MCP Protocol', inverted: false },
    { text: 'Generative UI', inverted: true },
    { text: 'React 19', inverted: false },
    { text: 'TypeScript', inverted: true },
    { text: 'Tailwind v4', inverted: false },
    { text: 'Canvas / 3D', inverted: false },
    { text: lang === 'zh' ? '竞见' : 'Jingjian', inverted: true },
    {
      text: lang === 'zh' ? '面试边注' : lang === 'ja' ? '面接辺注' : 'Interview Margin',
      inverted: false,
    },
    {
      text: lang === 'zh' ? '大肥鱼账本' : lang === 'ja' ? '大肥魚家計簿' : 'Dafeiyu Ledger',
      inverted: false,
    },
    { text: 'Signal Atlas', inverted: false },
    { text: 'ProofPR', inverted: false },
    { text: 'Hugo GBlog', inverted: false },
  ];
}

export const PhysicsBadgeWall: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const t = TRANSLATIONS[lang].physics;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const elRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bodiesRef = useRef<BadgeBody[]>([]);
  const dragRef = useRef<{
    idx: number;
    offsetX: number;
    offsetY: number;
    lastX: number;
    lastY: number;
  } | null>(null);

  const [zeroG, setZeroG] = useState(false);
  const zeroGRef = useRef(false);
  useEffect(() => {
    zeroGRef.current = zeroG;
  }, [zeroG]);

  const labels = getLabels(lang);

  const spawnBodies = () => {
    const stage = stageRef.current;
    const width = stage ? stage.clientWidth : 460;
    bodiesRef.current = labels.map((item, i) => {
      const w = Math.max(82, item.text.length * 10.5 + 28);
      const h = 36;
      const col = i % 3;
      const row = Math.floor(i / 3);
      return {
        id: i,
        label: item.text,
        inverted: item.inverted,
        w,
        h,
        x: Math.min(width - w - 12, Math.max(12, 24 + col * ((width - 60) / 3) + (Math.random() - 0.5) * 28)),
        y: 12 + row * 38 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 140,
        vy: Math.random() * 40,
        rot: (Math.random() - 0.5) * 16,
        vrot: (Math.random() - 0.5) * 35,
      };
    });
  };

  useEffect(() => {
    const nextLabels = getLabels(lang);
    bodiesRef.current.forEach((b, i) => {
      if (nextLabels[i]) {
        b.label = nextLabels[i].text;
        b.w = Math.max(82, nextLabels[i].text.length * 10.5 + 28);
      }
    });
  }, [lang]);

  useEffect(() => {
    spawnBodies();
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      rafId = window.requestAnimationFrame(step);
      if (document.hidden) {
        last = now;
        return;
      }
      const stage = stageRef.current;
      if (!stage) return;

      const dt = Math.min((now - last) / 1000, 0.032);
      last = now;

      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const bodies = bodiesRef.current;
      const gravity = zeroGRef.current ? 0 : 920;
      const drag = dragRef.current;

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (drag && drag.idx === i) continue;

        b.vy += gravity * dt;
        if (zeroGRef.current) {
          b.vx *= 0.996;
          b.vy *= 0.996;
        } else {
          b.vx *= 0.994;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vrot * dt;
        b.vrot *= 0.96;

        // Container wall collisions
        if (b.x < 6) {
          b.x = 6;
          b.vx = Math.abs(b.vx) * 0.65;
          b.vrot += b.vy * 0.08;
        } else if (b.x + b.w > W - 6) {
          b.x = W - 6 - b.w;
          b.vx = -Math.abs(b.vx) * 0.65;
          b.vrot -= b.vy * 0.08;
        }
        if (b.y < 6) {
          b.y = 6;
          b.vy = Math.abs(b.vy) * 0.6;
        } else if (b.y + b.h > H - 6) {
          b.y = H - 6 - b.h;
          b.vy = -Math.abs(b.vy) * 0.48;
          b.vx *= 0.88;
          b.rot *= 0.85;
          if (Math.abs(b.vy) < 18) b.vy = 0;
        }
      }

      // Pairwise AABB elastic collision resolution
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const b = bodies[j];
          const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (overlapX > 0 && overlapY > 0) {
            const aDragged = drag?.idx === i;
            const bDragged = drag?.idx === j;
            if (overlapX < overlapY) {
              const sign = a.x + a.w * 0.5 < b.x + b.w * 0.5 ? -1 : 1;
              const push = overlapX * 0.5;
              if (!aDragged) a.x += sign * push;
              if (!bDragged) b.x -= sign * push;
              const avgVx = (a.vx + b.vx) * 0.5;
              if (!aDragged) a.vx = avgVx + sign * 42;
              if (!bDragged) b.vx = avgVx - sign * 42;
            } else {
              const sign = a.y + a.h * 0.5 < b.y + b.h * 0.5 ? -1 : 1;
              const push = overlapY * 0.5;
              if (!aDragged) a.y += sign * push;
              if (!bDragged) b.y -= sign * push;
              const avgVy = (a.vy + b.vy) * 0.5;
              if (!aDragged) a.vy = avgVy + sign * 34;
              if (!bDragged) b.vy = avgVy - sign * 34;
            }
          }
        }
      }

      // Apply transforms directly to DOM (zero React re-renders!)
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const el = elRefs.current[i];
        if (el) {
          el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
        }
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const kickAll = () => {
    for (const b of bodiesRef.current) {
      b.vx += (Math.random() - 0.5) * 420;
      b.vy -= 260 + Math.random() * 260;
      b.vrot += (Math.random() - 0.5) * 140;
    }
  };

  return (
    <div className="kui-panel flex h-full flex-col rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-mono-ui text-xs font-medium text-[var(--text)]">
          {t.title}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setZeroG((v) => !v);
              kickAll();
            }}
            className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[10.5px] transition ${
              zeroG
                ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
            }`}
          >
            <Orbit className="h-3 w-3" />
            {zeroG ? t.zeroGOn : t.zeroGOff}
          </button>

          <button
            type="button"
            onClick={spawnBodies}
            title={t.resetTitle}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        onPointerMove={(e) => {
          const drag = dragRef.current;
          if (!drag || !stageRef.current) return;
          const rect = stageRef.current.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const b = bodiesRef.current[drag.idx];
          if (!b) return;
          b.vx = (mx - drag.lastX) * 28;
          b.vy = (my - drag.lastY) * 28;
          b.x = Math.max(6, Math.min(rect.width - b.w - 6, mx - drag.offsetX));
          b.y = Math.max(6, Math.min(rect.height - b.h - 6, my - drag.offsetY));
          drag.lastX = mx;
          drag.lastY = my;
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
        className="bg-dot-matrix relative min-h-[280px] flex-1 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] select-none touch-none sm:min-h-[340px]"
      >
        {labels.map((item, i) => (
          <div
            key={`${lang}-${i}`}
            ref={(el) => {
              elRefs.current[i] = el;
            }}
            onPointerDown={(e) => {
              const stage = stageRef.current;
              if (!stage) return;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              const rect = stage.getBoundingClientRect();
              const b = bodiesRef.current[i];
              if (!b) return;
              const mx = e.clientX - rect.left;
              const my = e.clientY - rect.top;
              dragRef.current = {
                idx: i,
                offsetX: mx - b.x,
                offsetY: my - b.y,
                lastX: mx,
                lastY: my,
              };
            }}
            style={{
              width: Math.max(82, item.text.length * 10.5 + 28),
              height: 36,
            }}
            className={`font-mono-ui absolute left-0 top-0 flex cursor-grab items-center justify-center rounded-full border text-xs font-medium shadow-md active:cursor-grabbing ${
              item.inverted
                ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'border-[var(--border-strong)] bg-[var(--surface-solid)] text-[var(--text)]'
            }`}
          >
            {item.text}
          </div>
        ))}
      </div>

      <div className="font-mono-ui mt-2.5 text-[10.5px] text-[var(--text-3)]">
        {t.hint}
      </div>
    </div>
  );
};
