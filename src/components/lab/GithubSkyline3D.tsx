import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';
import type { LangCode } from '../../types/kui';
import { sfx } from '../../utils/sfx';

export type SkylineVisualMode = 'topo' | 'prism';

interface GithubSkyline3DProps {
  weeks: number[][];
  username: string;
  mode: SkylineVisualMode;
  lang?: LangCode;
}

const DAY_NAMES: Record<LangCode, string[]> = {
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
  fr: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
};

const LEVEL_TAGS: Record<LangCode, string[]> = {
  zh: ['静默', '轻度提交', '稳定推进', '高频研发', '峰值爆发'],
  en: ['Quiet', 'Light', 'Steady', 'Active', 'Peak'],
  ja: ['静穏', 'ライト', '安定', '高頻度', 'ピーク'],
  fr: ['Calme', 'Léger', 'Régulier', 'Actif', 'Pic'],
};

const MONTH_LABELS: Record<LangCode, string[]> = {
  zh: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  fr: ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEP', 'OCT', 'NOV', 'DÉC'],
};

const UI_TEXT: Record<
  LangCode,
  {
    past: string;
    today: string;
    reset: string;
    weekAxis: [string, string, string];
    modeHint: Record<SkylineVisualMode, string>;
  }
> = {
  zh: {
    past: '12 个月前',
    today: '今天',
    reset: '回正视角',
    weekAxis: ['周一', '周三', '周五'],
    modeHint: {
      topo: '建筑等高线浮雕山脉 · 左早右今 · 划过山脊投射激光日期标尺',
      prism: '石英磨砂六棱光波阵 · 划过泛起液态涟漪 · 底部内嵌 12 月时间轴',
    },
  },
  en: {
    past: '12M AGO',
    today: 'TODAY',
    reset: 'Reset View',
    weekAxis: ['MON', 'WED', 'FRI'],
    modeHint: {
      topo: 'Architectural Topographic Relief · Left = Past → Right = Today · Hover ridges',
      prism: 'Frosted Quartz Hex-Wave Matrix · Fluid cursor ripples across 52-week deck',
    },
  },
  ja: {
    past: '12ヶ月前',
    today: '今日',
    reset: '視点リセット',
    weekAxis: ['月', '水', '金'],
    modeHint: {
      topo: '建築等高線レリーフ · 左が過去→右が今日 · ホバーで日付レーザー照準',
      prism: 'フロスト石英六角波紋マトリクス · ホバーで滑らかな波紋連動',
    },
  },
  fr: {
    past: 'IL Y A 12M',
    today: 'AUJOURD’HUI',
    reset: 'Réinitialiser',
    weekAxis: ['LUN', 'MER', 'VEN'],
    modeHint: {
      topo: 'Relief topographique architectural · Gauche = Passé → Droite = Aujourd’hui',
      prism: 'Matrice de quartz dépoli · Ondulations fluides au survol',
    },
  },
};

function computeCellDate(cols: number, weekIdx: number, dayIdx: number): Date {
  const totalDays = cols * 7;
  const cellIndex = weekIdx * 7 + dayIdx;
  const daysAgo = Math.max(0, totalDays - 1 - cellIndex);
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d;
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Center-weighted Gaussian smoothing + peak-preserving normalization for dramatic alpine relief */
function buildSmoothedField(weeks: number[][]): number[][] {
  const cols = weeks.length;
  const rows = 7;
  const raw: number[][] = Array.from({ length: cols }, (_, w) =>
    Array.from({ length: rows }, (_, d) => (weeks[w]?.[d] ?? 0) / 4)
  );

  // 1-pass center-weighted kernel keeps ridges velvety without flattening peak contrast
  const smoothed: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  let maxVal = 0;
  for (let w = 0; w < cols; w++) {
    for (let d = 0; d < rows; d++) {
      let sum = 0;
      let wSum = 0;
      for (let dw = -1; dw <= 1; dw++) {
        for (let dd = -1; dd <= 1; dd++) {
          const nw = w + dw;
          const nd = d + dd;
          if (nw >= 0 && nw < cols && nd >= 0 && nd < rows) {
            const weight = dw === 0 && dd === 0 ? 6 : dw === 0 || dd === 0 ? 2 : 0.85;
            sum += raw[nw][nd] * weight;
            wSum += weight;
          }
        }
      }
      const val = sum / wSum;
      smoothed[w][d] = val;
      if (val > maxVal) maxVal = val;
    }
  }

  // Re-normalize to preserve dramatic peak-to-valley altitude range
  const normFactor = maxVal > 0.08 ? 1 / maxVal : 1;
  for (let w = 0; w < cols; w++) {
    for (let d = 0; d < rows; d++) {
      const n = Math.min(1, smoothed[w][d] * normFactor);
      // Mix normalized alpine peak with raw density so silent zones stay low while peaks soar
      smoothed[w][d] = Math.pow(n, 1.18) * 0.82 + raw[w][d] * 0.28;
    }
  }
  return smoothed;
}

function sampleSmoothField(field: number[][], u: number, v: number): number {
  const cols = field.length;
  const rows = 7;
  const gx = Math.max(0, Math.min(cols - 1.001, u * (cols - 1)));
  const gy = Math.max(0, Math.min(rows - 1.001, v * (rows - 1)));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(cols - 1, x0 + 1);
  const y1 = Math.min(rows - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const a = field[x0][y0];
  const b = field[x1][y0];
  const c = field[x0][y1];
  const d = field[x1][y1];
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

/** High-DPI architectural calendar deck texture baked onto the 3D slab */
function createCalendarDeckTexture(cols: number, isDark: boolean, lang: LangCode): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const fg = isDark ? 'rgba(235, 240, 250, 0.78)' : 'rgba(20, 22, 28, 0.72)';
  const muted = isDark ? 'rgba(200, 210, 228, 0.34)' : 'rgba(20, 22, 28, 0.26)';
  const hairline = isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(17, 17, 19, 0.06)';
  const accent = isDark ? '#f5c76b' : '#111113';

  ctx.fillStyle = isDark ? '#2a2d35' : '#f5f6f8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const padL = 112;
  const padR = 76;
  const padT = 58;
  const padB = 118;
  const gridW = canvas.width - padL - padR;
  const gridH = canvas.height - padT - padB;

  ctx.strokeStyle = hairline;
  ctx.lineWidth = 1.5;
  for (let w = 0; w <= cols; w += 4) {
    const x = padL + (w / cols) * gridW;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + gridH);
    ctx.stroke();
  }
  for (let d = 0; d <= 7; d++) {
    const y = padT + (d / 7) * gridH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + gridW, y);
    ctx.stroke();
  }

  const [mon, wed, fri] = UI_TEXT[lang].weekAxis;
  ctx.fillStyle = muted;
  ctx.font = '600 22px "JetBrains Mono", "Space Grotesk", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  [
    { row: 1.5, text: mon },
    { row: 3.5, text: wed },
    { row: 5.5, text: fri },
  ].forEach((r) => ctx.fillText(r.text, padL - 20, padT + (r.row / 7) * gridH));

  const months = MONTH_LABELS[lang];
  ctx.font = '600 24px "JetBrains Mono", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let lastMonth = -1;
  for (let w = 0; w < cols; w++) {
    const dt = computeCellDate(cols, w, 0);
    const m = dt.getMonth();
    if (m !== lastMonth && w >= 1 && w <= cols - 2) {
      lastMonth = m;
      const x = padL + ((w + 0.5) / cols) * gridW;
      ctx.fillStyle = muted;
      ctx.fillRect(x - 1, padT + gridH + 10, 2, 12);
      ctx.fillStyle = fg;
      ctx.fillText(months[m], x, padT + gridH + 28);
    }
  }

  const arrowY = canvas.height - 32;
  ctx.strokeStyle = muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL + 150, arrowY);
  ctx.lineTo(canvas.width - padR - 120, arrowY);
  ctx.stroke();

  const tipX = canvas.width - padR - 114;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(tipX, arrowY);
  ctx.lineTo(tipX - 14, arrowY - 7);
  ctx.lineTo(tipX - 14, arrowY + 7);
  ctx.closePath();
  ctx.fill();

  ctx.font = '700 22px "JetBrains Mono", "Noto Sans SC", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.fillText(UI_TEXT[lang].past, padL, arrowY);

  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText(`${UI_TEXT[lang].today} ●`, canvas.width - padR, arrowY);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const TOPO_VERT = /* glsl */ `
uniform float uIntro;
uniform float uTime;
uniform vec2 uHoverUv;
uniform float uHoverActive;
varying vec2 vUv;
varying float vElev;
varying vec3 vNormalW;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  float stagger = clamp(uIntro * 1.45 - uv.x * 0.45, 0.0, 1.0);
  float eased = 1.0 - pow(1.0 - stagger, 3.0);
  float breath = sin(uTime * 1.15 + uv.x * 5.0 + uv.y * 3.5) * 0.02 * smoothstep(0.08, 0.65, position.y);
  float hoverDist = distance(uv, uHoverUv);
  float hoverBump = uHoverActive * exp(-hoverDist * hoverDist * 110.0) * 0.14;

  vec3 pos = position;
  pos.y = pos.y * eased + breath + hoverBump;
  vElev = pos.y;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = -mvPos.xyz;
  vNormalW = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

const TOPO_FRAG = /* glsl */ `
uniform float uDark;
uniform float uTime;
uniform vec2 uHoverUv;
uniform float uHoverActive;
varying vec2 vUv;
varying float vElev;
varying vec3 vNormalW;
varying vec3 vViewPos;

void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewPos);
  // Lower grazing key light carves crisp sunlit ridges vs. sculpted shadowed slopes
  vec3 L1 = normalize(vec3(0.58, 0.64, 0.50));
  vec3 L2 = normalize(vec3(-0.68, 0.38, -0.42));
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float diff = diff1 * 0.88 + diff2 * 0.24;
  vec3 H = normalize(L1 + V);
  float spec = pow(max(dot(N, H), 0.0), 32.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

  float h = clamp(vElev / 2.65, 0.0, 1.0);
  // Subtle valley ambient occlusion deepens the troughs between mountain peaks
  float valleyAO = mix(0.76, 1.08, smoothstep(0.0, 0.42, h));

  // Sculpted topographic elevation contours with crisp screen-space AA
  float majorBands = vElev * 7.6;
  float majorDist = abs(fract(majorBands - 0.5) - 0.5) / max(fwidth(majorBands), 0.001);
  float majorLine = 1.0 - smoothstep(0.42, 1.25, majorDist);

  // Subtle horizontal silk sheen sweeping softly across the ridges
  float sweep = exp(-pow(fract(vUv.x - uTime * 0.045) - 0.5, 2.0) * 32.0) * 0.16 * h;

  vec3 valleyCol;
  vec3 ridgeCol;
  vec3 contourCol;
  vec3 crestCol;

  if (uDark > 0.5) {
    valleyCol = vec3(0.14, 0.16, 0.21);
    ridgeCol = vec3(0.84, 0.87, 0.94);
    contourCol = mix(vec3(0.56, 0.62, 0.74), vec3(0.99, 0.83, 0.48), smoothstep(0.38, 0.88, h));
    crestCol = vec3(1.0, 0.85, 0.52);
  } else {
    valleyCol = vec3(0.95, 0.96, 0.98);
    ridgeCol = vec3(0.13, 0.15, 0.20);
    contourCol = mix(vec3(0.22, 0.25, 0.32), vec3(0.88, 0.64, 0.20), smoothstep(0.46, 0.92, h));
    crestCol = vec3(0.96, 0.77, 0.38);
  }

  vec3 col = mix(valleyCol, ridgeCol, pow(h, 0.82));
  col *= (0.54 + diff * 0.60) * valleyAO;
  col = mix(col, contourCol, majorLine * (0.38 + h * 0.52));
  col += crestCol * (spec * 0.38 + fresnel * (uDark > 0.5 ? 0.48 : 0.26) * (0.25 + h * 0.75) + sweep);

  // Laser hover ring directly on terrain surface
  float hd = distance(vUv, uHoverUv);
  float ring = (1.0 - smoothstep(0.01, 0.02, abs(hd - 0.025))) * uHoverActive;
  float spot = exp(-hd * hd * 210.0) * 0.38 * uHoverActive;
  col += vec3(0.98, 0.78, 0.36) * (ring * 0.95 + spot);

  float edgeX = smoothstep(0.0, 0.035, vUv.x) * smoothstep(1.0, 0.965, vUv.x);
  float edgeY = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
  float alpha = clamp(0.12 + edgeX * edgeY * 0.88, 0.0, 1.0);

  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * Refined Dual-Mode 3D GitHub Contribution Art Stage:
 * 1. `topo`  — Gaussian-smoothed GLSL Topographic Relief Sculpture + projected laser date reticle
 * 2. `prism` — Slender Frosted Quartz Hex-Wave Pillars with crystal caps + damped liquid cursor ripple
 */
export const GithubSkyline3D: React.FC<GithubSkyline3DProps> = ({
  weeks,
  username,
  mode,
  lang = 'zh',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const resetReqRef = useRef(0);
  const [hovered, setHovered] = useState<{
    dateStr: string;
    day: number;
    level: number;
  } | null>(null);
  const [isRotated, setIsRotated] = useState(false);

  const ui = UI_TEXT[lang];

  useEffect(() => {
    setHovered(null);
    setIsRotated(false);

    const host = hostRef.current;
    if (!host || !weeks.length) return;

    const getSize = () => ({
      w: Math.max(260, host.clientWidth || 640),
      h: Math.max(220, host.clientHeight || 268),
    });
    const initSize = getSize();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initSize.w, initSize.h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setClearColor(0x000000, 0);

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(24, initSize.w / initSize.h, 0.1, 100);
    if (mode === 'topo') {
      camera.position.set(0, 5.65, 16.8);
      camera.lookAt(0, 0.82, 0.08);
    } else {
      camera.position.set(0, 7.0, 16.4);
      camera.lookAt(0, 0.3, 0.14);
    }

    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa4b8, 1.06));

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.28);
    keyLight.position.set(7, 15, 10);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd2e2ff, 0.62);
    fillLight.position.set(-10, 6, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffd584, 0.85);
    rimLight.position.set(2, 7, -10);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const cols = weeks.length;
    const rows = 7;
    const total = cols * rows;
    const spacingX = 0.285;
    const spacingZ = 0.315;
    const terrainW = (cols - 1) * spacingX;
    const terrainD = (rows - 1) * spacingZ;
    const deckW = cols * spacingX + 1.65;
    const deckD = rows * spacingZ + 1.8;

    const initDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Architectural slim plinth with engraved 12-month timeline deck
    let deckTex = createCalendarDeckTexture(cols, initDark, lang);
    const sideMat = track(
      new THREE.MeshStandardMaterial({
        color: initDark ? 0x252830 : 0xe4e6ec,
        roughness: 0.68,
        metalness: 0.14,
      })
    );
    const topMat = track(
      new THREE.MeshStandardMaterial({
        map: deckTex,
        roughness: 0.88,
        metalness: 0.03,
      })
    );

    const plinthGeo = track(new THREE.BoxGeometry(deckW, 0.11, deckD));
    const plinth = new THREE.Mesh(plinthGeo, [
      sideMat,
      sideMat,
      topMat,
      sideMat,
      sideMat,
      sideMat,
    ]);
    plinth.position.set(-0.1, -0.065, 0.16);
    root.add(plinth);

    const edgeGeo = track(new THREE.EdgesGeometry(plinthGeo));
    const edgeMat = track(
      new THREE.LineBasicMaterial({
        color: initDark ? 0xffffff : 0x111113,
        transparent: true,
        opacity: initDark ? 0.14 : 0.09,
      })
    );
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    edgeLines.position.copy(plinth.position);
    root.add(edgeLines);

    // Soft studio drop shadow plane beneath the floating plinth
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 64;
    const sctx = shadowCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(128, 32, 12, 128, 32, 120);
    sg.addColorStop(0, 'rgba(12, 14, 20, 0.22)');
    sg.addColorStop(1, 'rgba(12, 14, 20, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 256, 64);
    const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
    const shadowPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(deckW * 1.12, deckD * 1.25)),
      track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: initDark ? 0.55 : 0.36,
        })
      )
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(-0.1, -0.15, 0.22);
    root.add(shadowPlane);

    const cells: {
      week: number;
      day: number;
      level: number;
      x: number;
      z: number;
      targetH: number;
      curH: number;
      dateStr: string;
    }[] = [];

    for (let w = 0; w < cols; w++) {
      for (let d = 0; d < rows; d++) {
        const level = Math.max(0, Math.min(4, weeks[w]?.[d] ?? 0));
        const x = (w - (cols - 1) * 0.5) * spacingX;
        const z = (d - (rows - 1) * 0.5) * spacingZ - 0.14;
        const targetH = level === 0 ? 0.05 : 0.18 + level * 0.32 + (level === 4 ? 0.2 : 0);
        cells.push({
          week: w,
          day: d,
          level,
          x,
          z,
          targetH,
          curH: 0.03,
          dateStr: formatIsoDate(computeCellDate(cols, w, d)),
        });
      }
    }
    const lastCell = cells[cells.length - 1];

    let topoMesh: THREE.Mesh | null = null;
    let topoUniforms: {
      uIntro: { value: number };
      uTime: { value: number };
      uDark: { value: number };
      uHoverUv: { value: THREE.Vector2 };
      uHoverActive: { value: number };
    } | null = null;
    let laserGroup: THREE.Group | null = null;

    let prismInstanced: THREE.InstancedMesh | null = null;
    let capInstanced: THREE.InstancedMesh | null = null;
    const prismWaveTarget = new THREE.Vector2(-99, -99);
    const prismWaveSmooth = new THREE.Vector2(-99, -99);

    // ---- MODE 1: REFINED GAUSSIAN-SMOOTHED GLSL TOPOGRAPHIC RELIEF ----
    if (mode === 'topo') {
      const smoothedField = buildSmoothedField(weeks);
      const segX = 160;
      const segZ = 44;
      const tGeo = track(new THREE.PlaneGeometry(terrainW + 0.5, terrainD + 0.65, segX, segZ));
      tGeo.rotateX(-Math.PI / 2);

      const posAttr = tGeo.attributes.position;
      const uvAttr = tGeo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const u = uvAttr.getX(i);
        const v = 1 - uvAttr.getY(i);
        const smoothH = sampleSmoothField(smoothedField, u, v);
        const maskX = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
        const maskY = Math.sin(Math.min(1, Math.max(0, v)) * Math.PI);
        const edgeMask = Math.pow(maskX, 0.14) * Math.pow(maskY, 0.24);
        const elev = (0.04 + Math.pow(smoothH, 1.02) * 2.85) * edgeMask;
        posAttr.setY(i, elev);
      }
      tGeo.computeVertexNormals();

      topoUniforms = {
        uIntro: { value: 0 },
        uTime: { value: 0 },
        uDark: { value: initDark ? 1 : 0 },
        uHoverUv: { value: new THREE.Vector2(-10, -10) },
        uHoverActive: { value: 0 },
      };

      const tMat = track(
        new THREE.ShaderMaterial({
          vertexShader: TOPO_VERT,
          fragmentShader: TOPO_FRAG,
          uniforms: topoUniforms,
          transparent: true,
          side: THREE.DoubleSide,
        })
      );
      topoMesh = new THREE.Mesh(tGeo, tMat);
      topoMesh.position.set(0, 0.01, -0.14);
      root.add(topoMesh);

      // Sleek hairline laser reticle pin projected on ridge hover
      laserGroup = new THREE.Group();
      laserGroup.visible = false;
      const beamMat = track(
        new THREE.MeshBasicMaterial({ color: 0xf5b951, transparent: true, opacity: 0.92 })
      );
      const beam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 1.25, 8)), beamMat);
      beam.position.y = 0.625;
      laserGroup.add(beam);
      const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 12, 12)), beamMat);
      tip.position.y = 1.26;
      laserGroup.add(tip);
      root.add(laserGroup);
    }

    // ---- MODE 2: SLENDER FROSTED QUARTZ HEX-WAVE MATRIX + LUMINOUS CAPS ----
    if (mode === 'prism') {
      const hexGeo = track(new THREE.CylinderGeometry(0.088, 0.094, 1.0, 6));
      const prismMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.16,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          transparent: true,
          opacity: 0.86,
        })
      );
      prismInstanced = new THREE.InstancedMesh(hexGeo, prismMat, total);
      prismInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(prismInstanced);

      // Crisp crystal luminous top-cap disks for jewel-like finish
      const capGeo = track(new THREE.CylinderGeometry(0.086, 0.086, 0.035, 6));
      const capMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.2,
          metalness: 0.35,
        })
      );
      capInstanced = new THREE.InstancedMesh(capGeo, capMat, total);
      capInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(capInstanced);
    }

    // Pulsing TODAY beacon pin on the right-most latest cell
    const beaconMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.075, 14, 14)),
      track(new THREE.MeshBasicMaterial({ color: 0xf5b951 }))
    );
    beaconMesh.position.set(lastCell.x, mode === 'topo' ? 0.95 : lastCell.targetH + 0.34, lastCell.z);
    root.add(beaconMesh);

    // Refined frosted quartz crystal palettes (light, airy, architectural — never chunky/dark!)
    const PRISM_LIGHT = [
      new THREE.Color(0xf0f2f6),
      new THREE.Color(0xdbe0ea),
      new THREE.Color(0xb4bdce),
      new THREE.Color(0x6e788d),
      new THREE.Color(0x2d3240),
    ];
    const PRISM_DARK = [
      new THREE.Color(0x3e4350),
      new THREE.Color(0x586174),
      new THREE.Color(0x8894ad),
      new THREE.Color(0xc2cde2),
      new THREE.Color(0xf2f5fc),
    ];
    const CAP_LIGHT = [
      new THREE.Color(0xf5f6f9),
      new THREE.Color(0xe6eaf2),
      new THREE.Color(0xcfd6e4),
      new THREE.Color(0x9ca6ba),
      new THREE.Color(0xf2c268),
    ];
    const CAP_DARK = [
      new THREE.Color(0x4d5364),
      new THREE.Color(0x707b92),
      new THREE.Color(0xa6b4cf),
      new THREE.Color(0xe2eaf8),
      new THREE.Color(0xffd782),
    ];
    const HOVER_GOLD = new THREE.Color(0xf5b951);

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-9, -9);

    const DEFAULT_YAW = -0.11;
    const DEFAULT_PITCH = 0.22;
    let dragActive = false;
    let lastX = 0;
    let lastY = 0;
    let yaw = DEFAULT_YAW;
    let pitch = DEFAULT_PITCH;
    let velYaw = 0;
    let velPitch = 0;
    let hoveredIdx = -1;
    let lastHoverKey = '';
    let lastThemeDark = initDark;
    let handledReset = resetReqRef.current;
    const startTime = performance.now();

    const applyPrismColors = (isDark: boolean, activeIdx: number) => {
      if (!prismInstanced || !capInstanced) return;
      const bodyPal = isDark ? PRISM_DARK : PRISM_LIGHT;
      const capPal = isDark ? CAP_DARK : CAP_LIGHT;
      for (let i = 0; i < total; i++) {
        tmpCol.copy(i === activeIdx ? HOVER_GOLD : bodyPal[cells[i].level]);
        prismInstanced.setColorAt(i, tmpCol);
        tmpCol.copy(i === activeIdx ? HOVER_GOLD : capPal[cells[i].level]);
        capInstanced.setColorAt(i, tmpCol);
      }
      if (prismInstanced.instanceColor) prismInstanced.instanceColor.needsUpdate = true;
      if (capInstanced.instanceColor) capInstanced.instanceColor.needsUpdate = true;
    };
    applyPrismColors(initDark, -1);

    const onDown = (e: PointerEvent) => {
      dragActive = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velYaw = 0;
      velPitch = 0;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }
      if (!dragActive) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      velYaw = dx * 0.008;
      velPitch = dy * 0.0045;
      yaw += velYaw;
      pitch = Math.max(-0.08, Math.min(0.62, pitch + velPitch));
      if (Math.abs(yaw - DEFAULT_YAW) > 0.1 || Math.abs(pitch - DEFAULT_PITCH) > 0.08) {
        setIsRotated(true);
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!dragActive) return;
      dragActive = false;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onLeave = () => {
      pointer.set(-9, -9);
      prismWaveTarget.set(-99, -99);
      if (topoUniforms) topoUniforms.uHoverActive.value = 0;
      if (laserGroup) laserGroup.visible = false;
      if (hoveredIdx !== -1 || lastHoverKey !== '') {
        hoveredIdx = -1;
        lastHoverKey = '';
        setHovered(null);
        applyPrismColors(lastThemeDark, -1);
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove, { passive: true });
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onUp);
    dom.addEventListener('pointerleave', onLeave);

    const onResize = () => {
      const next = getSize();
      camera.aspect = next.w / next.h;
      camera.updateProjectionMatrix();
      renderer.setSize(next.w, next.h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let disposed = false;
    let lastNow = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      if (document.hidden) return;

      const t = now * 0.001;
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const introT = Math.min(1, (now - startTime) / 950);

      if (isDark !== lastThemeDark) {
        lastThemeDark = isDark;
        const nextTex = createCalendarDeckTexture(cols, isDark, lang);
        topMat.map = nextTex;
        topMat.needsUpdate = true;
        deckTex.dispose();
        deckTex = nextTex;
        sideMat.color.setHex(isDark ? 0x252830 : 0xe4e6ec);
        edgeMat.color.setHex(isDark ? 0xffffff : 0x111113);
        edgeMat.opacity = isDark ? 0.14 : 0.09;
        applyPrismColors(isDark, hoveredIdx);
      }

      if (resetReqRef.current !== handledReset) {
        velYaw = 0;
        velPitch = 0;
        yaw += (DEFAULT_YAW - yaw) * Math.min(1, dt * 8);
        pitch += (DEFAULT_PITCH - pitch) * Math.min(1, dt * 8);
        if (Math.abs(yaw - DEFAULT_YAW) < 0.006 && Math.abs(pitch - DEFAULT_PITCH) < 0.006) {
          yaw = DEFAULT_YAW;
          pitch = DEFAULT_PITCH;
          handledReset = resetReqRef.current;
          setIsRotated(false);
        }
      } else if (!dragActive) {
        yaw += velYaw;
        pitch = Math.max(-0.08, Math.min(0.62, pitch + velPitch));
        velYaw *= Math.pow(0.91, dt * 60);
        velPitch *= Math.pow(0.9, dt * 60);
      }

      root.rotation.y = yaw;
      root.rotation.x = pitch;

      const pointerActive =
        !dragActive && pointer.x >= -1 && pointer.x <= 1 && pointer.y >= -1 && pointer.y <= 1;

      if (mode === 'topo' && topoUniforms && topoMesh) {
        topoUniforms.uIntro.value = introT;
        topoUniforms.uTime.value = t;
        topoUniforms.uDark.value = isDark ? 1 : 0;

        if (pointerActive) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObject(topoMesh, false);
          if (hits.length > 0 && hits[0].uv) {
            const uv = hits[0].uv;
            topoUniforms.uHoverUv.value.lerp(uv, Math.min(1, dt * 16));
            topoUniforms.uHoverActive.value +=
              (1 - topoUniforms.uHoverActive.value) * Math.min(1, dt * 12);

            const wIdx = Math.max(0, Math.min(cols - 1, Math.floor(uv.x * cols)));
            const dIdx = Math.max(0, Math.min(rows - 1, Math.floor((1 - uv.y) * rows)));
            const c = cells[wIdx * rows + dIdx];
            if (laserGroup) {
              const localPt = topoMesh.worldToLocal(hits[0].point.clone());
              laserGroup.position.set(localPt.x, localPt.y + 0.02, localPt.z - 0.14);
              laserGroup.visible = true;
            }
            if (c && c.dateStr !== lastHoverKey) {
              lastHoverKey = c.dateStr;
              if (c.level >= 3) sfx.tick(740 + c.level * 55, 0.01);
              setHovered({ dateStr: c.dateStr, day: c.day, level: c.level });
            }
          } else {
            topoUniforms.uHoverActive.value *= Math.pow(0.84, dt * 60);
            if (laserGroup) laserGroup.visible = false;
          }
        }
      }

      if (mode === 'prism' && prismInstanced && capInstanced) {
        let nextHover = -1;
        if (pointerActive) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObject(prismInstanced, false);
          if (hits.length > 0 && hits[0].instanceId !== undefined) {
            nextHover = hits[0].instanceId;
            const c = cells[nextHover];
            prismWaveTarget.set(c.x, c.z);
          }
        }
        if (prismWaveTarget.x < -50) {
          prismWaveSmooth.set(-99, -99);
        } else if (prismWaveSmooth.x < -50) {
          prismWaveSmooth.copy(prismWaveTarget);
        } else {
          prismWaveSmooth.lerp(prismWaveTarget, Math.min(1, dt * 12));
        }

        if (nextHover !== hoveredIdx) {
          hoveredIdx = nextHover;
          applyPrismColors(isDark, hoveredIdx);
          if (hoveredIdx >= 0) {
            const c = cells[hoveredIdx];
            if (c.level >= 2) sfx.tick(740 + c.level * 55, 0.01);
            setHovered({ dateStr: c.dateStr, day: c.day, level: c.level });
          } else {
            setHovered(null);
          }
        }

        for (let i = 0; i < total; i++) {
          const c = cells[i];
          const stagger = Math.max(0, Math.min(1, introT * 1.45 - (c.week / cols) * 0.45));
          const eased = 1 - Math.pow(1 - stagger, 3);
          const dWave = Math.hypot(c.x - prismWaveSmooth.x, c.z - prismWaveSmooth.y);
          const ripple = prismWaveSmooth.x > -50 ? Math.exp(-dWave * dWave * 1.15) * 0.36 : 0;
          const ambient =
            Math.sin(t * 1.6 + c.week * 0.32 + c.day * 0.55) * 0.03 * (c.level > 0 ? 1 : 0.2);
          const desiredH = Math.max(0.035, c.targetH * eased + ripple + ambient);
          c.curH += (desiredH - c.curH) * Math.min(1, dt * 10);

          const s = i === hoveredIdx ? 1.24 : 1 + ripple * 0.32;
          dummy.position.set(c.x, c.curH * 0.5, c.z);
          dummy.scale.set(s, c.curH, s);
          dummy.updateMatrix();
          prismInstanced.setMatrixAt(i, dummy.matrix);

          dummy.position.set(c.x, c.curH + 0.018, c.z);
          dummy.scale.set(s, 1, s);
          dummy.updateMatrix();
          capInstanced.setMatrixAt(i, dummy.matrix);
        }
        prismInstanced.instanceMatrix.needsUpdate = true;
        capInstanced.instanceMatrix.needsUpdate = true;
      }

      const bScale = 0.9 + Math.sin(t * 3.0) * 0.14;
      beaconMesh.scale.setScalar(bScale);

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('pointerleave', onLeave);
      deckTex.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (dom.parentElement === host) host.removeChild(dom);
    };
  }, [weeks, mode, lang]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]/60">
      <div
        ref={hostRef}
        data-cursor="3D · ORBIT"
        className="h-[246px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[272px]"
      />

      {/* Top HUD: real calendar date inspection + reset camera button */}
      <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-ui rounded-full border border-[var(--border)] bg-[var(--surface-solid)]/88 px-2.5 py-0.5 text-[10px] tracking-[0.1em] text-[var(--text-2)] backdrop-blur-md">
            @{username} · 52W
          </span>
          {hovered && (
            <span className="font-mono-ui rounded-full border border-[var(--border-strong)] bg-[var(--invert-bg)] px-2.5 py-0.5 text-[10px] text-[var(--invert-text)] shadow-xs">
              {hovered.dateStr} · {DAY_NAMES[lang][hovered.day]} · {LEVEL_TAGS[lang][hovered.level]}
            </span>
          )}
        </div>

        {isRotated && (
          <button
            type="button"
            onClick={() => {
              sfx.tick(720, 0.02);
              resetReqRef.current += 1;
            }}
            className="font-mono-ui pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-solid)]/92 px-2.5 py-0.5 text-[10px] text-[var(--text-2)] backdrop-blur-md transition hover:text-[var(--text)]"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            {ui.reset}
          </button>
        )}
      </div>

      {/* Bottom directional hint + TODAY dot legend */}
      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between gap-2">
        <span className="font-mono-ui truncate text-[9.5px] tracking-wide text-[var(--text-3)]">
          {ui.modeHint[mode]}
        </span>
        <span className="font-mono-ui hidden shrink-0 items-center gap-1 text-[9.5px] text-[var(--text-3)] sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          {ui.today}
        </span>
      </div>
    </div>
  );
};
