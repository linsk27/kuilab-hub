import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Check, Copy, RotateCcw } from 'lucide-react';
import { PROFILE } from '../../data/knowledge';
import type { LangCode } from '../../types/kui';
import { sfx } from '../../utils/sfx';

interface LanyardPass3DProps {
  lang: LangCode;
}

const COPY: Record<
  LangCode,
  {
    hint: string;
    flip: string;
    copied: string;
    copyWechat: string;
    role: string;
    access: string;
  }
> = {
  zh: {
    hint: '可全屏拖拽甩动 · 双击翻转背面',
    flip: '翻转背面',
    copied: '已复制微信',
    copyWechat: '复制微信 linsk27',
    role: 'AI & FULL-STACK ENGINEER',
    access: 'CREATOR PASS · LEVEL 01',
  },
  en: {
    hint: 'Drag freely anywhere · Double-click to flip',
    flip: 'Flip Pass',
    copied: 'WeChat Copied',
    copyWechat: 'Copy WeChat linsk27',
    role: 'AI & FULL-STACK ENGINEER',
    access: 'CREATOR PASS · LEVEL 01',
  },
  ja: {
    hint: '画面内で自由にドラッグ · ダブルクリックで反転',
    flip: '裏面へ',
    copied: 'コピー済み',
    copyWechat: 'WeChat linsk27 をコピー',
    role: 'AI & FULL-STACK ENGINEER',
    access: 'CREATOR PASS · LEVEL 01',
  },
  fr: {
    hint: 'Glisser librement · Double-clic pour retourner',
    flip: 'Retourner',
    copied: 'WeChat copié',
    copyWechat: 'Copier WeChat linsk27',
    role: 'AI & FULL-STACK ENGINEER',
    access: 'PASS CRÉATEUR · NIVEAU 01',
  },
};

interface RopeNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

const SEGMENTS = 10;

/**
 * Frameless, Unclipped, Full-Viewport Top-Anchored 3D Physics Lanyard Pass.
 * - Renders via Portal at z-[60] across the entire viewport so dragging/flinging never clips.
 * - Lanyard strap anchors directly to the real top edge of the website (y = 0) above the header!
 * - Underlying slot provides clean open breathing space in AboutPage with zero enclosing box border.
 */
export const LanyardPass3D: React.FC<LanyardPass3DProps> = ({ lang }) => {
  const ui = COPY[lang];
  const slotRef = useRef<HTMLDivElement | null>(null);
  const strapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardWrapRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const holoFrontRef = useRef<HTMLDivElement | null>(null);
  const holoBackRef = useRef<HTMLDivElement | null>(null);

  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const flippedRef = useRef(false);
  flippedRef.current = flipped;

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    x: 0,
    y: 0,
    offX: 0,
    offY: 0,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const slot = slotRef.current;
    const canvas = strapCanvasRef.current;
    if (!slot || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;

    // Anchor X aligns with the open slot center; Anchor Y stays pinned to the real top edge of the page (scrolled naturally)
    const getAnchor = () => {
      const rect = slot.getBoundingClientRect();
      const scrollY = window.scrollY || 0;
      const ax = rect.left + rect.width * 0.5;
      // Pin directly to top of document (y = 0 in page coordinates => -scrollY in viewport coordinates)
      const ay = -scrollY;
      // Natural hanging length so the card rests gracefully centered inside the About hero slot
      const desiredTipY = rect.top + Math.min(130, rect.height * 0.24);
      const totalRopeLen = Math.max(130, Math.min(340, desiredTipY - ay));
      return { ax, ay, segLen: totalRopeLen / SEGMENTS, slotBottom: rect.bottom };
    };

    const init = getAnchor();
    const nodes: RopeNode[] = Array.from({ length: SEGMENTS + 1 }, (_, i) => ({
      x: init.ax + (i === SEGMENTS ? 28 : i * 2.2),
      y: init.ay + i * init.segLen,
      px: init.ax + (i === SEGMENTS ? 20 : i * 1.4),
      py: init.ay + i * init.segLen,
    }));

    let smoothRotZ = 0;
    let smoothRotY = 0;
    let smoothRotX = 0;
    let flipAngle = 0;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onWindowMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
    };

    const onWindowUp = () => {
      if (dragRef.current.active) {
        sfx.foleyLanyardClink(0.72);
      }
      dragRef.current.active = false;
    };

    window.addEventListener('pointermove', onWindowMove, { passive: true });
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);

    let rafId = 0;
    let disposed = false;
    let lastNow = performance.now();
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

    const step = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(step);
      if (document.hidden) return;

      const dt = Math.min((now - lastNow) / 1000, 0.033);
      lastNow = now;
      const stepScale = clamp(dt * 60, 0.35, 1.35);

      const t = now * 0.001;
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const { ax, ay, segLen, slotBottom } = getAnchor();

      // Fade out gently when scrolled completely past Section 01 so lanyard doesn't linger on lower sections
      const visibility = Math.max(0, Math.min(1, (slotBottom - 40) / 160));
      if (cardWrapRef.current) {
        cardWrapRef.current.style.opacity = visibility.toFixed(3);
        cardWrapRef.current.style.pointerEvents = visibility > 0.2 ? 'auto' : 'none';
      }
      if (visibility <= 0.01) {
        ctx.clearRect(0, 0, vw, vh);
        return;
      }

      // 1. Critically-damped, velocity-clamped Verlet physics (immune to 120Hz/144Hz jitter & drag explosions)
      const breeze = Math.sin(t * 1.1) * 0.022 * stepScale;
      const damp = Math.pow(0.952, stepScale);
      for (let i = 1; i <= SEGMENTS; i++) {
        const n = nodes[i];
        const vx = clamp((n.x - n.px) * damp, -16, 16);
        const vy = clamp((n.y - n.py) * damp, -16, 16);
        n.px = n.x;
        n.py = n.y;
        const gravity = (i === SEGMENTS ? 0.92 : 0.42) * stepScale * stepScale;
        n.x += vx + breeze;
        n.y += vy + gravity;
      }

      nodes[0].x = ax;
      nodes[0].y = ay;
      const tip = nodes[SEGMENTS];

      // Softly tether dragged target within physical rope reach so tension never spikes/twitches
      let clampedTargetX = tip.x;
      let clampedTargetY = tip.y;
      if (dragRef.current.active) {
        let tx = clamp(dragRef.current.x - dragRef.current.offX, 56, vw - 56);
        let ty = clamp(dragRef.current.y - dragRef.current.offY, 36, vh - 96);
        const maxReach = SEGMENTS * segLen * 1.12;
        const rx = tx - ax;
        const ry = ty - ay;
        const rDist = Math.hypot(rx, ry);
        if (rDist > maxReach) {
          tx = ax + (rx / rDist) * maxReach;
          ty = ay + (ry / rDist) * maxReach;
        }
        clampedTargetX = tx;
        clampedTargetY = ty;

        const prevX = tip.x;
        const prevY = tip.y;
        tip.x += (tx - tip.x) * 0.36;
        tip.y += (ty - tip.y) * 0.36;
        // Gentle weighted release momentum (never inverted or amplified)
        tip.px = tip.x - clamp(tip.x - prevX, -12, 12) * 0.55;
        tip.py = tip.y - clamp(tip.y - prevY, -12, 12) * 0.55;
      }

      // 2. Constraint relaxation for taut, jitter-free woven strap
      for (let iter = 0; iter < 12; iter++) {
        nodes[0].x = ax;
        nodes[0].y = ay;
        if (dragRef.current.active) {
          tip.x += (clampedTargetX - tip.x) * 0.25;
          tip.y += (clampedTargetY - tip.y) * 0.25;
        }
        for (let i = 0; i < SEGMENTS; i++) {
          const a = nodes[i];
          const b = nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const diff = (dist - segLen) / dist;
          if (i === 0) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else if (dragRef.current.active && i + 1 === SEGMENTS) {
            a.x += dx * diff;
            a.y += dy * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
          }
        }
      }

      // 3. Draw woven lanyard strap anchored to real website top (y = 0)
      ctx.clearRect(0, 0, vw, vh);
      ctx.save();
      ctx.globalAlpha = visibility;

      const drawStrapPath = (offsetX: number) => {
        ctx.beginPath();
        ctx.moveTo(nodes[0].x + offsetX, nodes[0].y);
        for (let i = 1; i < SEGMENTS; i++) {
          const xc = (nodes[i].x + nodes[i + 1].x) * 0.5 + offsetX;
          const yc = (nodes[i].y + nodes[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(nodes[i].x + offsetX, nodes[i].y, xc, yc);
        }
        ctx.lineTo(tip.x + offsetX, tip.y + 4);
      };

      // Cast shadow across page
      ctx.save();
      drawStrapPath(6);
      ctx.strokeStyle = isLight ? 'rgba(17,17,19,0.09)' : 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // Main woven ribbon
      ctx.save();
      drawStrapPath(0);
      ctx.strokeStyle = isLight ? '#18191d' : '#23262d';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Metallic edge stitch
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.3)' : 'rgba(232,198,142,0.45)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();

      // Top website edge machined anchor clip
      if (ay > -14) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(ax - 13, ay - 2, 26, 10, 4);
        ctx.fillStyle = isLight ? '#18181b' : '#d6d8e0';
        ctx.fill();
        ctx.restore();
      }

      // Metal swivel clasp right above badge
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(tip.x - 11, tip.y - 4, 22, 13, 4);
      ctx.fillStyle = isLight ? '#3a3d45' : '#bfc4d0';
      ctx.fill();
      ctx.restore();

      ctx.restore();

      // 4. Smooth heavy-pass 3D swing angles (damped & clamped so card never twitches)
      const prev = nodes[SEGMENTS - 1];
      const ropeAngleDeg = (Math.atan2(tip.x - prev.x, tip.y - prev.y) * 180) / Math.PI;
      const vx = clamp(tip.x - tip.px, -12, 12);
      const vy = clamp(tip.y - tip.py, -12, 12);

      const targetRotZ = clamp(-ropeAngleDeg * 0.72 - vx * 0.42, -24, 24);
      const targetRotY = clamp(vx * 1.45, -22, 22);
      const targetRotX = clamp(-vy * 0.95, -16, 16);

      smoothRotZ += (targetRotZ - smoothRotZ) * 0.14;
      smoothRotY += (targetRotY - smoothRotY) * 0.12;
      smoothRotX += (targetRotX - smoothRotX) * 0.12;

      const targetFlip = flippedRef.current ? 180 : 0;
      flipAngle += (targetFlip - flipAngle) * 0.14;

      if (cardWrapRef.current) {
        const cardW = 240;
        cardWrapRef.current.style.transform = `translate3d(${(tip.x - cardW * 0.5).toFixed(1)}px, ${(tip.y + 4).toFixed(1)}px, 0) perspective(1100px) rotateZ(${smoothRotZ.toFixed(2)}deg) rotateX(${smoothRotX.toFixed(2)}deg) rotateY(${(smoothRotY + flipAngle).toFixed(2)}deg)`;
      }

      if (glareRef.current) {
        const gx = 50 + smoothRotY * 1.8;
        const gy = 35 + smoothRotX * 1.8;
        glareRef.current.style.background = `radial-gradient(260px circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,244,218,0.26), transparent 65%)`;
      }

      // Angle-reactive Holographic Rainbow Foil Coating (React Bits ProfileCard craft)
      const tiltIntensity = Math.min(1, (Math.abs(smoothRotY) + Math.abs(smoothRotX)) / 24);
      const holoAngle = 115 + smoothRotY * 2.6 + smoothRotX * 1.4;
      const holoShift = (smoothRotY * 3.2 + t * 18) % 360;
      const holoBg = `linear-gradient(${holoAngle.toFixed(1)}deg, transparent 16%, hsla(${(195 + holoShift) % 360}, 92%, 72%, 0.22) 34%, hsla(${(285 + holoShift) % 360}, 90%, 76%, 0.26) 50%, hsla(${(42 + holoShift) % 360}, 95%, 72%, 0.24) 66%, transparent 84%)`;
      if (holoFrontRef.current) {
        holoFrontRef.current.style.backgroundImage = holoBg;
        holoFrontRef.current.style.opacity = (0.28 + tiltIntensity * 0.62).toFixed(2);
      }
      if (holoBackRef.current) {
        holoBackRef.current.style.backgroundImage = holoBg;
        holoBackRef.current.style.opacity = (0.24 + tiltIntensity * 0.58).toFixed(2);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
      window.cancelAnimationFrame(rafId);
    };
  }, [mounted]);

  const handleCopyWechat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(PROFILE.wechat);
      sfx.tick(780, 0.024);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const portalOverlay =
    mounted && typeof document !== 'undefined'
      ? createPortal(
          <div className="pointer-events-none fixed inset-0 z-[60] overflow-visible select-none">
            <canvas
              ref={strapCanvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* Unclipped 3D Swinging & Flippable Metallic Pass Card */}
            <div
              ref={cardWrapRef}
              data-cursor="DRAG · FLIP"
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button, a')) return;
                const cardRect = e.currentTarget.getBoundingClientRect();
                const tipScreenX = cardRect.left + cardRect.width * 0.5;
                const tipScreenY = cardRect.top;
                dragRef.current = {
                  active: true,
                  pointerId: e.pointerId,
                  x: e.clientX,
                  y: e.clientY,
                  offX: e.clientX - tipScreenX,
                  offY: e.clientY - tipScreenY,
                };
              }}
              onDoubleClick={() => {
                sfx.foleyLanyardClink(0.95);
                setFlipped((f) => !f);
              }}
              style={{
                transformOrigin: '50% 0%',
                transformStyle: 'preserve-3d',
              }}
              className="pointer-events-auto absolute left-0 top-0 h-[296px] w-[240px] cursor-grab will-change-transform active:cursor-grabbing"
            >
              {/* Front Face */}
              <div
                style={{ backfaceVisibility: 'hidden' }}
                className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-solid)] p-4 shadow-[0_28px_60px_-16px_rgba(0,0,0,0.42)]"
              >
                <div className="mx-auto h-1.5 w-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg)]" />
                <div ref={glareRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
                <div
                  ref={holoFrontRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 mix-blend-color-dodge transition-opacity duration-150"
                />

                <div className="relative flex items-center justify-between pt-2">
                  <span className="font-mono-ui text-[9.5px] tracking-[0.18em] text-[var(--text-3)]">
                    KUI LAB · ID
                  </span>
                  <span className="font-mono-ui rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-2 py-0.5 text-[8.5px] font-medium text-[var(--text)]">
                    ACTIVE
                  </span>
                </div>

                <div className="relative my-auto space-y-3 py-2">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg)]">
                      <img
                        src="/avatar.jpg"
                        alt="404_@林达"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold tracking-tight text-[var(--text)]">
                        {PROFILE.handle}
                      </div>
                      <div className="font-mono-ui truncate text-[10px] text-[var(--text-3)]">
                        Linda · 林仕逵
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/75 px-3 py-2">
                    <div className="font-mono-ui text-[8.5px] tracking-[0.15em] text-[var(--text-3)]">
                      {ui.access}
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-medium text-[var(--text)]">
                      {ui.role}
                    </div>
                  </div>
                </div>

                <div className="relative space-y-1.5 border-t border-[var(--border)] pt-2.5">
                  <div className="flex h-5 items-stretch gap-[2px] opacity-80" aria-hidden="true">
                    {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 1, 2, 2, 1, 3, 1, 2].map(
                      (wBar, idx) => (
                        <span
                          key={idx}
                          style={{ flexGrow: wBar }}
                          className={idx % 2 === 0 ? 'bg-[var(--text)]' : 'bg-transparent'}
                        />
                      )
                    )}
                  </div>
                  <div className="font-mono-ui flex items-center justify-between text-[9px] text-[var(--text-3)]">
                    <span>*KUI-5802*</span>
                    <span>KUILAB.CN</span>
                  </div>
                </div>
              </div>

              {/* Back Face */}
              <div
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--invert-bg)] p-4 text-[var(--invert-text)] shadow-[0_28px_60px_-16px_rgba(0,0,0,0.48)]"
              >
                <div className="mx-auto h-1.5 w-11 rounded-full bg-[var(--invert-text)]/25" />
                <div
                  ref={holoBackRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 mix-blend-color-dodge transition-opacity duration-150"
                />

                <div className="space-y-2 pt-2">
                  <div className="font-mono-ui text-[9px] tracking-[0.18em] opacity-65">
                    DIRECT CHANNELS
                  </div>
                  <div className="text-sm font-semibold leading-snug">
                    AI Agent · Generative UI · WebGL
                  </div>
                  <p className="text-[10.5px] leading-relaxed opacity-75">
                    Guangdong / Beijing · UTC+8
                  </p>
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={handleCopyWechat}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-[var(--invert-text)] px-3 py-2 text-[11px] font-medium text-[var(--invert-bg)] transition hover:opacity-90"
                  >
                    <span>{copied ? ui.copied : ui.copyWechat}</span>
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <a
                      href={PROFILE.github}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono-ui inline-flex items-center justify-center gap-1 rounded-xl border border-current/25 py-1.5 text-[10px] transition hover:bg-current/10"
                    >
                      <span>GitHub</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                    <a
                      href={PROFILE.bilibili}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono-ui inline-flex items-center justify-center gap-1 rounded-xl border border-current/25 py-1.5 text-[10px] transition hover:bg-current/10"
                    >
                      <span>{lang === 'zh' ? 'B站' : 'Bilibili'}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="font-mono-ui flex items-center justify-between border-t border-current/15 pt-2 text-[8.5px] opacity-60">
                  <span>VERIFIED PASS</span>
                  <span>2026</span>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {/* Open Frameless Stage Footprint (zero enclosing border or clipping!) */}
      <div
        ref={slotRef}
        className="relative flex min-h-[430px] w-full flex-col items-center justify-end pb-2 lg:min-h-[480px]"
      >
        {/* Subtle studio floor contact glow beneath hanging badge */}
        <div
          aria-hidden="true"
          className="pointer-events-none mb-5 h-5 w-44 rounded-full bg-[var(--text)]/[0.06] blur-md"
        />

        {/* Whisper-clean frameless bottom action strip */}
        <div className="relative z-10 flex items-center gap-2">
          <span className="font-mono-ui text-[10.5px] tracking-wide text-[var(--text-3)]">
            {ui.hint}
          </span>
          <button
            type="button"
            onClick={() => {
              sfx.tick(720, 0.025);
              setFlipped((f) => !f);
            }}
            className="font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/85 px-2.5 py-1 text-[10px] text-[var(--text-2)] backdrop-blur-md transition hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{ui.flip}</span>
          </button>
        </div>
      </div>

      {portalOverlay}
    </>
  );
};
