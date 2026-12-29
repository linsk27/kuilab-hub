import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, RotateCcw } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode, ThemeMode } from '../../types/kui';
import { sfx } from '../../utils/sfx';

type Difficulty = 'easy' | 'pro' | 'insane';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const W = 760;
const H = 400;
const PADDLE_W = 10;
const PADDLE_H = 74;
const BALL_R = 6;

const AI_CONFIG: Record<Difficulty, { speed: number; jitter: number; label: string }> = {
  easy: { speed: 240, jitter: 36, label: 'EASY' },
  pro: { speed: 370, jitter: 14, label: 'PRO' },
  insane: { speed: 540, jitter: 2, label: 'NEURAL' },
};

function predictBallY(bx: number, by: number, vx: number, vy: number, targetX: number) {
  const pts: { x: number; y: number }[] = [{ x: bx, y: by }];
  if (vx <= 0) return { targetY: H / 2, pts };
  let x = bx;
  let y = by;
  let dy = vy;
  let guard = 0;
  while (x < targetX && guard < 8) {
    guard++;
    const timeToTarget = (targetX - x) / vx;
    const timeToWall =
      dy > 0 ? (H - BALL_R - y) / dy : dy < 0 ? (BALL_R - y) / dy : Infinity;
    if (timeToWall < timeToTarget) {
      x += vx * timeToWall;
      y += dy * timeToWall;
      dy = -dy;
      pts.push({ x, y });
    } else {
      y += dy * timeToTarget;
      x = targetX;
      pts.push({ x, y });
      break;
    }
  }
  return { targetY: Math.max(PADDLE_H / 2, Math.min(H - PADDLE_H / 2, y)), pts };
}

export const NeuralPongGame: React.FC<{ theme: ThemeMode; lang: LangCode }> = ({
  theme,
  lang,
}) => {
  const t = TRANSLATIONS[lang].games.pong;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(true);
  const [difficulty, setDifficulty] = useState<Difficulty>('pro');
  const [showAiVision, setShowAiVision] = useState(true);
  const [score, setScore] = useState({ player: 0, ai: 0, rally: 0, best: 0 });

  const cfgRef = useRef({ theme, running, difficulty, showAiVision });
  useEffect(() => {
    cfgRef.current = { theme, running, difficulty, showAiVision };
  }, [theme, running, difficulty, showAiVision]);

  const gameRef = useRef({
    py: H / 2 - PADDLE_H / 2,
    ay: H / 2 - PADDLE_H / 2,
    targetPy: H / 2 - PADDLE_H / 2,
    bx: W / 2,
    by: H / 2,
    vx: 310,
    vy: 170,
    rally: 0,
    best: 0,
    playerScore: 0,
    aiScore: 0,
    keys: { up: false, down: false },
    trail: [] as { x: number; y: number }[],
    sparks: [] as Spark[],
    aiNoise: 0,
  });

  const resetBall = (dir: number) => {
    const g = gameRef.current;
    g.bx = W / 2;
    g.by = H / 2 + (Math.random() - 0.5) * 120;
    const speed = 320;
    const angle = (Math.random() - 0.5) * 0.7;
    g.vx = Math.cos(angle) * speed * dir;
    g.vy = Math.sin(angle) * speed;
    g.rally = 0;
    g.trail = [];
    g.aiNoise = (Math.random() - 0.5) * 2;
  };

  const resetMatch = () => {
    const g = gameRef.current;
    g.playerScore = 0;
    g.aiScore = 0;
    g.rally = 0;
    g.py = H / 2 - PADDLE_H / 2;
    g.ay = H / 2 - PADDLE_H / 2;
    g.targetPy = g.py;
    resetBall(1);
    setScore({ player: 0, ai: 0, rally: 0, best: g.best });
    setRunning(true);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        gameRef.current.keys.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        gameRef.current.keys.down = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        gameRef.current.keys.up = false;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        gameRef.current.keys.down = false;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let last = performance.now();

    const spawnSparks = (x: number, y: number, dir: number) => {
      const g = gameRef.current;
      for (let i = 0; i < 10; i++) {
        const ang = (Math.random() - 0.5) * 1.4;
        const spd = 80 + Math.random() * 190;
        g.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd * dir,
          vy: Math.sin(ang) * spd,
          life: 1,
        });
      }
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;

      const g = gameRef.current;
      const { theme: th, running: isRun, difficulty: diff, showAiVision: vision } =
        cfgRef.current;
      const isLight = th === 'light';

      const bgColor = isLight ? '#f4f5f7' : '#2d3038';
      const fgColor = isLight ? '#18181b' : '#f4f5f7';
      const midColor = isLight ? 'rgba(24,24,27,0.22)' : 'rgba(244,245,247,0.26)';
      const rayColor = isLight ? 'rgba(24,24,27,0.34)' : 'rgba(244,245,247,0.36)';

      const aiPaddleX = W - 26 - PADDLE_W;
      const playerPaddleX = 26;

      // Predict AI target trajectory
      const pred = predictBallY(g.bx, g.by, g.vx, g.vy, aiPaddleX);

      if (isRun) {
        // Player paddle (keyboard + smooth pointer follow)
        if (g.keys.up) g.targetPy -= 460 * dt;
        if (g.keys.down) g.targetPy += 460 * dt;
        g.targetPy = Math.max(10, Math.min(H - PADDLE_H - 10, g.targetPy));
        g.py += (g.targetPy - g.py) * Math.min(1, dt * 22);

        // AI paddle
        const ai = AI_CONFIG[diff];
        const desiredAy =
          g.vx > 0
            ? pred.targetY - PADDLE_H / 2 + g.aiNoise * ai.jitter
            : H / 2 - PADDLE_H / 2;
        const deltaAy = desiredAy - g.ay;
        const maxStep = ai.speed * dt;
        g.ay += Math.max(-maxStep, Math.min(maxStep, deltaAy));
        g.ay = Math.max(10, Math.min(H - PADDLE_H - 10, g.ay));

        // Ball motion
        g.bx += g.vx * dt;
        g.by += g.vy * dt;

        // Top / bottom wall bounce
        if (g.by - BALL_R < 0) {
          g.by = BALL_R;
          g.vy = Math.abs(g.vy);
          sfx.pongHit(true);
        } else if (g.by + BALL_R > H) {
          g.by = H - BALL_R;
          g.vy = -Math.abs(g.vy);
          sfx.pongHit(true);
        }

        // Player paddle collision
        if (
          g.vx < 0 &&
          g.bx - BALL_R <= playerPaddleX + PADDLE_W &&
          g.bx + BALL_R >= playerPaddleX &&
          g.by + BALL_R >= g.py &&
          g.by - BALL_R <= g.py + PADDLE_H
        ) {
          const hitNorm = ((g.by - (g.py + PADDLE_H / 2)) / (PADDLE_H / 2));
          const speed = Math.min(680, Math.hypot(g.vx, g.vy) * 1.055);
          const angle = hitNorm * 0.92;
          g.bx = playerPaddleX + PADDLE_W + BALL_R;
          g.vx = Math.cos(angle) * speed;
          g.vy = Math.sin(angle) * speed;
          g.rally += 1;
          g.best = Math.max(g.best, g.rally);
          g.aiNoise = (Math.random() - 0.5) * 2;
          sfx.pongHit(false);
          spawnSparks(g.bx, g.by, 1);
          setScore({
            player: g.playerScore,
            ai: g.aiScore,
            rally: g.rally,
            best: g.best,
          });
        }

        // AI paddle collision
        if (
          g.vx > 0 &&
          g.bx + BALL_R >= aiPaddleX &&
          g.bx - BALL_R <= aiPaddleX + PADDLE_W &&
          g.by + BALL_R >= g.ay &&
          g.by - BALL_R <= g.ay + PADDLE_H
        ) {
          const hitNorm = ((g.by - (g.ay + PADDLE_H / 2)) / (PADDLE_H / 2));
          const speed = Math.min(680, Math.hypot(g.vx, g.vy) * 1.055);
          const angle = hitNorm * 0.9;
          g.bx = aiPaddleX - BALL_R;
          g.vx = -Math.cos(angle) * speed;
          g.vy = Math.sin(angle) * speed;
          g.rally += 1;
          g.best = Math.max(g.best, g.rally);
          sfx.pongHit(false);
          spawnSparks(g.bx, g.by, -1);
          setScore({
            player: g.playerScore,
            ai: g.aiScore,
            rally: g.rally,
            best: g.best,
          });
        }

        // Scoring
        if (g.bx < -20) {
          g.aiScore += 1;
          resetBall(1);
          setScore({
            player: g.playerScore,
            ai: g.aiScore,
            rally: 0,
            best: g.best,
          });
        } else if (g.bx > W + 20) {
          g.playerScore += 1;
          resetBall(-1);
          setScore({
            player: g.playerScore,
            ai: g.aiScore,
            rally: 0,
            best: g.best,
          });
        }

        g.trail.push({ x: g.bx, y: g.by });
        if (g.trail.length > 14) g.trail.shift();

        for (let i = g.sparks.length - 1; i >= 0; i--) {
          const sp = g.sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt * 2.8;
          if (sp.life <= 0) g.sparks.splice(i, 1);
        }
      }

      // Render Arena (pure fillRect + minimal dashed prediction ray, 60fps zero overhead)
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, W, H);

      // Center dashed court divider
      ctx.fillStyle = midColor;
      for (let y = 12; y < H - 12; y += 22) {
        ctx.fillRect(W / 2 - 1, y, 2, 10);
      }

      // Live Neural AI Trajectory Prediction Ray
      if (vision && g.vx > 0 && pred.pts.length > 1) {
        ctx.save();
        ctx.strokeStyle = rayColor;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pred.pts[0].x, pred.pts[0].y);
        for (let i = 1; i < pred.pts.length; i++) {
          ctx.lineTo(pred.pts[i].x, pred.pts[i].y);
        }
        ctx.stroke();
        ctx.restore();

        // Predicted intercept crosshair
        const lastPt = pred.pts[pred.pts.length - 1];
        ctx.fillStyle = rayColor;
        ctx.fillRect(lastPt.x - 5, lastPt.y - 1, 10, 2);
        ctx.fillRect(lastPt.x - 1, lastPt.y - 5, 2, 10);
      }

      // Ball motion trail
      for (let i = 0; i < g.trail.length; i++) {
        const pt = g.trail[i];
        const ratio = (i + 1) / g.trail.length;
        const s = BALL_R * 1.7 * ratio;
        ctx.globalAlpha = ratio * 0.25;
        ctx.fillStyle = fgColor;
        ctx.fillRect(pt.x - s / 2, pt.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;

      // Hit sparks
      ctx.fillStyle = fgColor;
      for (let i = 0; i < g.sparks.length; i++) {
        const sp = g.sparks[i];
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      // Paddles & Ball
      ctx.fillStyle = fgColor;
      ctx.fillRect(playerPaddleX, g.py, PADDLE_W, PADDLE_H);
      ctx.fillRect(aiPaddleX, g.ay, PADDLE_W, PADDLE_H);
      ctx.fillRect(g.bx - BALL_R, g.by - BALL_R, BALL_R * 2, BALL_R * 2);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const y = ((e.clientY - rect.top) / rect.height) * H;
    gameRef.current.targetPy = Math.max(
      10,
      Math.min(H - PADDLE_H - 10, y - PADDLE_H / 2)
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    handlePointerMove(e);
  };

  return (
    <div className="kui-panel rounded-2xl p-4 sm:p-6">
      {/* Scoreboard & Controls */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:mb-4 sm:gap-3">
        <div className="font-mono-ui flex items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-2)] sm:gap-2">
            <span>YOU</span>
            <span className="text-xl font-bold tabular-nums text-[var(--text)] sm:text-2xl">
              {score.player}
            </span>
          </div>
          <span className="text-[var(--text-3)]">:</span>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-2)] sm:gap-2">
            <span className="text-xl font-bold tabular-nums text-[var(--text)] sm:text-2xl">
              {score.ai}
            </span>
            <span>KUI AI</span>
          </div>
          <span className="hidden rounded-md border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--text-2)] sm:inline-block">
            RALLY {score.rally} · BEST {score.best}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['easy', 'pro', 'insane'] as Difficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficulty(d)}
              className={`font-mono-ui cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] transition ${
                difficulty === d
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {AI_CONFIG[d].label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowAiVision((v) => !v)}
            title={t.aiRayTitle}
            className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition ${
              showAiVision
                ? 'border-[var(--border-strong)] bg-[var(--surface-solid)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-3)]'
            }`}
          >
            {showAiVision ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {t.aiRay}
          </button>

          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            aria-label={running ? 'Pause' : 'Resume'}
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={resetMatch}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            aria-label="Reset match"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Playable 60fps Arena (supports touch drag capture on mobile) */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-strong)]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          style={{ width: '100%', aspectRatio: `${W} / ${H}` }}
          className="block touch-none select-none sm:cursor-none"
          aria-label="Playable Neural Pong Game"
        />
      </div>

      {/* Dedicated Mobile Touch Paddle Bar (thumb never blocks the arena!) */}
      <div className="mt-3 flex items-center gap-2 md:hidden">
        <button
          type="button"
          onPointerDown={() => {
            gameRef.current.keys.up = true;
          }}
          onPointerUp={() => {
            gameRef.current.keys.up = false;
          }}
          onPointerLeave={() => {
            gameRef.current.keys.up = false;
          }}
          onPointerCancel={() => {
            gameRef.current.keys.up = false;
          }}
          className="font-mono-ui flex-1 touch-none select-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface-solid)] py-3 text-xs font-semibold text-[var(--text)] active:bg-[var(--invert-bg)] active:text-[var(--invert-text)]"
        >
          ▲ UP
        </button>
        <button
          type="button"
          onPointerDown={() => {
            gameRef.current.keys.down = true;
          }}
          onPointerUp={() => {
            gameRef.current.keys.down = false;
          }}
          onPointerLeave={() => {
            gameRef.current.keys.down = false;
          }}
          onPointerCancel={() => {
            gameRef.current.keys.down = false;
          }}
          className="font-mono-ui flex-1 touch-none select-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface-solid)] py-3 text-xs font-semibold text-[var(--text)] active:bg-[var(--invert-bg)] active:text-[var(--invert-text)]"
        >
          ▼ DOWN
        </button>
      </div>

      <div className="font-mono-ui mt-3 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[var(--text-3)] sm:text-[11px]">
        <span>{t.leftHint}</span>
        <span>{t.rightHint}</span>
      </div>
    </div>
  );
};
