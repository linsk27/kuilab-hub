import React, { useEffect, useRef, useState } from 'react';
import type { CloudForm, CoreState, ThemeMode } from '../types/kui';
import { sfx } from '../utils/sfx';

interface NeuralPointCloudProps {
  src?: string;
  theme: ThemeMode;
  coreState: CoreState;
  size?: number;
}

const FORMS: { id: CloudForm; label: string }[] = [
  { id: 'avatar', label: '01' },
  { id: 'sphere', label: '02' },
  { id: 'torus', label: '03' },
  { id: 'tensor', label: '04' },
];

const BUCKET_ALPHA = [0.2, 0.36, 0.52, 0.68, 0.84, 0.98];
const BUCKET_COUNT = BUCKET_ALPHA.length;
const TAU = Math.PI * 2;
const SPRITE_SIZE = 32;
const SPRITE_RADIUS_RATIO = 0.42;
const DIAMETER_SCALE = 1 / SPRITE_RADIUS_RATIO; // Maps curR -> sprite draw width/height

// Cache processed avatar luminance/edges/background per src so tab switches render on frame 1
const AVATAR_CACHE = new Map<
  string,
  { norm: Float32Array; edgesArr: Float32Array; bgArr: Uint8Array }
>();

function createDotSprites(color: string): HTMLCanvasElement[] {
  const half = SPRITE_SIZE * 0.5;
  const r = SPRITE_SIZE * SPRITE_RADIUS_RATIO;
  return BUCKET_ALPHA.map((alpha) => {
    const c = document.createElement('canvas');
    c.width = SPRITE_SIZE;
    c.height = SPRITE_SIZE;
    const g = c.getContext('2d');
    if (g) {
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.beginPath();
      g.arc(half, half, r, 0, TAU);
      g.fill();
    }
    return c;
  });
}

interface Point3D {
  ax: number; ay: number; az: number; // Avatar plane
  sx: number; sy: number; sz: number; // Fibonacci sphere
  tx: number; ty: number; tz: number; // Torus ring
  wx: number; wy: number; wz: number; // Tensor wave lattice
  x: number; y: number; z: number;
  lightR: number; lightA: number;
  darkR: number; darkA: number;
  geoActive: boolean;
  ox: number; oy: number;
  curR: number;
  curA: number;
  phase: number;
}

const NeuralPointCloudInner: React.FC<NeuralPointCloudProps> = ({
  src = '/avatar.jpg',
  theme,
  coreState,
  size = 420,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [form, setForm] = useState<CloudForm>('avatar');

  const stateRef = useRef({ theme, coreState, form });
  const pointsRef = useRef<Point3D[]>([]);
  const pointerRef = useRef({ x: -999, y: -999, active: false });
  const rippleRef = useRef({ x: size / 2, y: size / 2, t: 99 });

  useEffect(() => {
    stateRef.current = { theme, coreState, form };
  }, [theme, coreState, form]);

  // Build 46x46 (2,116) 3D points seeded with avatar luminance, linework & 3 geometric morph targets
  useEffect(() => {
    const gridSide = 46;
    const count = gridSide * gridSide;
    const geoCount = count >> 1; // 1,058 uniform points for geometric 3D sculptures
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    const buildPoints = (
      lums: Float32Array | null,
      edgesArr: Float32Array | null,
      bgArr: Uint8Array | null
    ) => {
      const pts: Point3D[] = [];
      const torusU = 46;
      const torusV = 23;
      const tensorCols = 33;
      const tensorRows = 32;

      for (let i = 0; i < count; i++) {
        const rIdx = Math.floor(i / gridSide);
        const cIdx = i % gridSide;

        const gx = (cIdx / (gridSide - 1)) * 2 - 1;
        const gy = (rIdx / (gridSide - 1)) * 2 - 1;

        const lum = lums ? lums[i] : 0.6;
        const edge = edgesArr ? edgesArr[i] : 0;
        const isBg = bgArr ? bgArr[i] === 1 : false;

        const radialDist = Math.hypot(gx, gy);
        const mask =
          radialDist >= 1.02
            ? 0
            : radialDist > 0.84
              ? 1 - (radialDist - 0.84) / 0.18
              : 1;

        let lightR = 0;
        let lightA = 0;
        let darkR = 0;
        let darkA = 0;
        if (mask > 0.02 && !isBg) {
          const lightTone = Math.min(1, Math.pow(1 - lum, 1.1) * 0.72 + edge * 0.62);
          lightR = (0.6 + lightTone * 2.55) * mask;
          lightA = (0.2 + lightTone * 0.78) * mask;

          const hairFloor = lum < 0.16 ? 0.26 : 0;
          const darkTone = Math.min(
            1,
            Math.max(hairFloor, Math.pow(lum, 0.9) * 0.9) + edge * 0.42
          );
          darkR = (0.5 + darkTone * 2.5) * mask;
          darkA = (0.2 + darkTone * 0.8) * mask;
        }

        // 1. Avatar 3D relief plane
        const ax = gx * 0.96;
        const ay = gy * 0.96;
        const az = (lum - 0.5) * 0.16;

        // 2, 3, 4. Uniform 1,058-point geometric targets
        const geoActive = (i & 1) === 0;
        const gi = i >> 1;

        // Fibonacci Sphere
        const yNorm = 1 - (gi / (geoCount - 1)) * 2;
        const radiusAtY = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
        const theta = goldenAngle * gi;
        const sx = Math.cos(theta) * radiusAtY;
        const sy = yNorm;
        const sz = Math.sin(theta) * radiusAtY;

        // Sculptural Torus (46 x 23 = 1,058)
        const u = ((gi % torusU) / torusU) * TAU;
        const v = (Math.floor(gi / torusU) / torusV) * TAU;
        const R = 0.78;
        const r = 0.34;
        const tx = (R + r * Math.cos(v)) * Math.cos(u);
        const ty = r * Math.sin(v) * 1.15;
        const tz = (R + r * Math.cos(v)) * Math.sin(u);

        // Tensor Wave Lattice (33 x 32)
        const tc = gi % tensorCols;
        const tr = Math.min(tensorRows - 1, Math.floor(gi / tensorCols));
        const wx = (tc / (tensorCols - 1)) * 2.24 - 1.12;
        const wz = (tr / (tensorRows - 1)) * 2.24 - 1.12;
        const wy = Math.sin(wx * 2.6) * Math.cos(wz * 2.6) * 0.3;

        const initDark = stateRef.current.theme === 'dark';
        pts.push({
          ax, ay, az,
          sx, sy, sz,
          tx, ty, tz,
          wx, wy, wz,
          x: ax, y: ay, z: az,
          lightR, lightA,
          darkR, darkA,
          geoActive,
          ox: 0, oy: 0,
          curR: initDark ? darkR : lightR,
          curA: initDark ? darkA : lightA,
          phase: (i * 0.11) % TAU,
        });
      }

      pointsRef.current = pts;
    };

    const cached = AVATAR_CACHE.get(src);
    if (cached) {
      buildPoints(cached.norm, cached.edgesArr, cached.bgArr);
      return;
    }

    let cancelled = false;
    let processed = false;
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }

    const handleLoaded = () => {
      if (cancelled || processed || img.naturalWidth === 0) return;
      processed = true;
      const off = document.createElement('canvas');
      off.width = gridSide;
      off.height = gridSide;
      const octx = off.getContext('2d');
      if (!octx) {
        buildPoints(null, null, null);
        return;
      }

      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const minSide = Math.min(w, h);
      const sx = (w - minSide) / 2;
      const sy = (h - minSide) / 2;
      octx.drawImage(img, sx, sy, minSide, minSide, 0, 0, gridSide, gridSide);

      let data: Uint8ClampedArray;
      try {
        data = octx.getImageData(0, 0, gridSide, gridSide).data;
      } catch {
        buildPoints(null, null, null);
        return;
      }
      const raw = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        raw[i] =
          (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
      }

      const sorted = Array.from(raw).sort((a, b) => a - b);
      const lo = sorted[Math.floor(sorted.length * 0.03)] ?? 0;
      const hi = sorted[Math.floor(sorted.length * 0.97)] ?? 1;
      const span = Math.max(hi - lo, 0.05);

      const norm = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        norm[i] = Math.max(0, Math.min(1, (raw[i] - lo) / span));
      }

      const at = (r: number, c: number) =>
        norm[
          Math.max(0, Math.min(gridSide - 1, r)) * gridSide +
            Math.max(0, Math.min(gridSide - 1, c))
        ];
      const edgesArr = new Float32Array(count);
      for (let r = 0; r < gridSide; r++) {
        for (let c = 0; c < gridSide; c++) {
          const gx =
            -at(r - 1, c - 1) + at(r - 1, c + 1) -
            2 * at(r, c - 1) + 2 * at(r, c + 1) -
            at(r + 1, c - 1) + at(r + 1, c + 1);
          const gy =
            -at(r - 1, c - 1) - 2 * at(r - 1, c) - at(r - 1, c + 1) +
            at(r + 1, c - 1) + 2 * at(r + 1, c) + at(r + 1, c + 1);
          edgesArr[r * gridSide + c] = Math.min(1, Math.hypot(gx, gy) * 0.9);
        }
      }

      const bgArr = new Uint8Array(count);
      const q: number[] = [];
      const seed = (idx: number) => {
        if (!bgArr[idx] && norm[idx] > 0.05 && norm[idx] < 0.34 && edgesArr[idx] < 0.25) {
          bgArr[idx] = 1;
          q.push(idx);
        }
      };
      for (let c = 0; c < gridSide; c++) seed(c);
      for (let r = 0; r < Math.floor(gridSide * 0.65); r++) {
        seed(r * gridSide);
        seed(r * gridSide + (gridSide - 1));
      }
      let head = 0;
      while (head < q.length) {
        const cur = q[head++];
        const r = Math.floor(cur / gridSide);
        const c = cur % gridSide;
        if (r > 0) seed((r - 1) * gridSide + c);
        if (r < gridSide - 1) seed((r + 1) * gridSide + c);
        if (c > 0) seed(r * gridSide + (c - 1));
        if (c < gridSide - 1) seed(r * gridSide + (c + 1));
      }

      AVATAR_CACHE.set(src, { norm, edgesArr, bgArr });
      buildPoints(norm, edgesArr, bgArr);
    };

    // Bind handlers BEFORE setting src so cached images never miss onload
    img.onload = handleLoaded;
    img.onerror = () => {
      if (!cancelled && !processed) {
        processed = true;
        buildPoints(null, null, null);
      }
    };
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      handleLoaded();
    }

    return () => {
      cancelled = true;
    };
  }, [src]);

  // 60fps Sprite-Blitted 3D Morphing Loop (zero path tessellation, zero arc/stroke calls)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lightSprites = createDotSprites('#18181b');
    const darkSprites = createDotSprites('#f4f4f5');

    let rafId = 0;
    let last = performance.now();
    let angleY = 0;
    let angleX = 0;
    let t = 0;

    const repelRadius = 96;
    const repelRadiusSq = repelRadius * repelRadius;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) {
        last = now;
        return;
      }

      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const points = pointsRef.current;
      const count = points.length;
      if (count === 0) return;

      const { theme: th, coreState: st, form: curForm } = stateRef.current;
      const isLight = th === 'light';
      const sprites = isLight ? lightSprites : darkSprites;
      const isAvatar = curForm === 'avatar';
      const isSphere = curForm === 'sphere';
      const isTorus = curForm === 'torus';
      const isTensor = curForm === 'tensor';
      const ptr = pointerRef.current;
      const rip = rippleRef.current;

      rip.t += dt;
      const ripActive = rip.t < 0.42;
      const ripWf = rip.t * 720;
      const ripFade = ripActive ? 1 - rip.t / 0.42 : 0;

      const aiBoost =
        st === 'thinking'
          ? 2.2
          : st === 'speaking'
            ? 2.4
            : st === 'listening'
              ? 1.75
              : st === 'streaming'
                ? 1.55
                : 1.0;
      t += dt * aiBoost;

      const rotLerp = 1 - Math.exp(-5.5 * dt);
      if (isAvatar) {
        const targetY = ptr.active ? (ptr.x / size - 0.5) * 0.28 : Math.sin(t * 0.55) * 0.06;
        const targetX = ptr.active ? -(ptr.y / size - 0.5) * 0.22 : Math.cos(t * 0.45) * 0.04;
        angleY += (targetY - angleY) * rotLerp;
        angleX += (targetX - angleX) * rotLerp;
      } else {
        angleY += dt * 0.28 * aiBoost;
        const targetX = isTensor
          ? 0.62
          : isTorus
            ? 0.52
            : 0.24 + (ptr.active ? (ptr.y / size - 0.5) * 0.22 : 0);
        angleX += (targetX - angleX) * rotLerp;
      }

      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);

      const cx = size * 0.5;
      const cy = size * 0.5;
      const scale = isAvatar ? size * 0.43 : size * 0.34;
      const fov = 3.4;

      const morphLerp = 1 - Math.exp(-7.5 * dt);
      const styleLerp = 1 - Math.exp(-9.5 * dt);
      const follow = 1 - Math.exp(-20 * dt);
      const breatheAmp =
        st === 'speaking'
          ? 0.055
          : st === 'listening'
            ? 0.036
            : isSphere
              ? st !== 'idle'
                ? 0.05
                : 0.02
              : 0;

      ctx.clearRect(0, 0, size, size);

      for (let i = 0; i < count; i++) {
        const p = points[i];

        if (!isAvatar && !p.geoActive && p.curR < 0.08 && p.curA < 0.02) {
          continue;
        }

        let gx = p.ax;
        let gy = p.ay;
        let gz = p.az;
        if (isSphere) {
          gx = p.sx; gy = p.sy; gz = p.sz;
        } else if (isTorus) {
          gx = p.tx; gy = p.ty; gz = p.tz;
        } else if (isTensor) {
          gx = p.wx;
          gz = p.wz;
          gy = Math.sin(p.wx * 2.6 + t * 1.4) * Math.cos(p.wz * 2.6 - t * 0.9) * 0.32;
        }

        p.x += (gx - p.x) * morphLerp;
        p.y += (gy - p.y) * morphLerp;
        p.z += (gz - p.z) * morphLerp;

        const breathe =
          breatheAmp > 0
            ? st === 'speaking'
              ? 1 + Math.sin(t * 4.4 + p.phase * 1.4) * breatheAmp * 0.65 + Math.cos(t * 7.2) * breatheAmp * 0.35
              : 1 + Math.sin(t * 1.8 + p.phase) * breatheAmp
            : 1;
        const rx = p.x * breathe;
        const ry = p.y * breathe;
        const rz = p.z * breathe;

        const x1 = rx * cosY - rz * sinY;
        const z1 = rx * sinY + rz * cosY;
        const y2 = ry * cosX - z1 * sinX;
        const z2 = ry * sinX + z1 * cosX;

        const persp = fov / (fov - z2);
        const baseSx = cx + x1 * scale * persp;
        const baseSy = cy + y2 * scale * persp;

        let targetOx = 0;
        let targetOy = 0;
        if (ptr.active) {
          const dx = baseSx - ptr.x;
          const dy = baseSy - ptr.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < repelRadiusSq && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const f = 1 - dist / repelRadius;
            const push = (f * f * 17) / dist;
            targetOx += dx * push;
            targetOy += dy * push;
          }
        }

        if (ripActive) {
          const rdx = baseSx - rip.x;
          const rdy = baseSy - rip.y;
          const rdist = Math.sqrt(rdx * rdx + rdy * rdy);
          const band = Math.abs(rdist - ripWf);
          if (band < 28 && rdist > 0.01) {
            const kick = ((1 - band / 28) * 10 * ripFade) / rdist;
            targetOx += rdx * kick;
            targetOy += rdy * kick;
          }
        }

        p.ox += (targetOx - p.ox) * follow;
        p.oy += (targetOy - p.oy) * follow;

        let targetR: number;
        let targetA: number;
        if (isAvatar) {
          targetR = isLight ? p.lightR : p.darkR;
          targetA = isLight ? p.lightA : p.darkA;
        } else if (!p.geoActive) {
          targetR = 0;
          targetA = 0;
        } else {
          const depth = Math.max(0, Math.min(1, (z2 + 1.15) / 2.3));
          targetR = 0.78 + depth * 1.55;
          targetA = 0.22 + depth * 0.76;
        }

        p.curR += (targetR - p.curR) * styleLerp;
        p.curA += (targetA - p.curA) * styleLerp;

        if (p.curR >= 0.34 && p.curA >= 0.05) {
          const d = p.curR * DIAMETER_SCALE;
          const halfD = d * 0.5;
          const b = Math.min(BUCKET_COUNT - 1, (p.curA * BUCKET_COUNT) | 0);
          ctx.drawImage(sprites[b], baseSx + p.ox - halfD, baseSy + p.oy - halfD, d, d);
        }
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [size]);

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * size,
      y: ((e.clientY - rect.top) / rect.height) * size,
      active: true,
    };
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    rippleRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * size,
      y: ((e.clientY - rect.top) / rect.height) * size,
      t: 0,
    };
    sfx.morphChime();
    setForm((prev) => {
      const idx = FORMS.findIndex((f) => f.id === prev);
      return FORMS[(idx + 1) % FORMS.length].id;
    });
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handleMove}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
      onClick={handleClick}
      className="block aspect-square w-[min(228px,60vw,31dvh)] max-w-full cursor-pointer select-none bg-transparent sm:w-[340px] lg:w-[400px]"
      aria-label="Interactive 3D point cloud avatar"
    />
  );
};

export const NeuralPointCloud = React.memo(NeuralPointCloudInner);
