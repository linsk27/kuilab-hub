import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';
import type { LangCode } from '../../types/kui';
import { sfx } from '../../utils/sfx';

interface GithubSkyline3DProps {
  weeks: number[][];
  username: string;
  lang?: LangCode;
}

const DAY_NAMES: Record<LangCode, string[]> = {
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
  fr: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
};

const LEVEL_TAGS: Record<LangCode, string[]> = {
  zh: ['静默', '轻度提交', '稳定推进', '高频研发', '核心突破'],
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
    hint: string;
    weekAxis: [string, string, string];
  }
> = {
  zh: {
    past: '12 个月前',
    today: '今天',
    reset: '回正视角',
    hint: '左早右今 · 拖拽环视 · 悬浮任意柱体查看精确日期',
    weekAxis: ['周一', '周三', '周五'],
  },
  en: {
    past: '12M AGO',
    today: 'TODAY',
    reset: 'Reset View',
    hint: 'Left = Past → Right = Today · Drag to orbit · Hover to inspect date',
    weekAxis: ['MON', 'WED', 'FRI'],
  },
  ja: {
    past: '12ヶ月前',
    today: '今日',
    reset: '視点リセット',
    hint: '左が過去 → 右が今日 · ドラッグ回転 · ホバーで日付表示',
    weekAxis: ['月', '水', '金'],
  },
  fr: {
    past: 'IL Y A 12M',
    today: 'AUJOURD’HUI',
    reset: 'Réinitialiser',
    hint: 'Gauche = Passé → Droite = Aujourd’hui · Glisser pour pivoter',
    weekAxis: ['LUN', 'MER', 'VEN'],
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

/**
 * High-DPI canvas texture baked directly onto the 3D architectural deck surface:
 * crisp hairline grid + real 12-month timeline ticks + Mon/Wed/Fri axis + PAST → TODAY directional arrow.
 * Rotates in true 3D perspective with the skyline so users ALWAYS have clear spatial & time orientation.
 */
function createCalendarDeckTexture(cols: number, isDark: boolean, lang: LangCode): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const fg = isDark ? 'rgba(235, 240, 250, 0.72)' : 'rgba(24, 24, 28, 0.68)';
  const muted = isDark ? 'rgba(200, 210, 228, 0.34)' : 'rgba(24, 24, 28, 0.24)';
  const hairline = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(17, 17, 19, 0.075)';
  const accent = isDark ? '#f5c76b' : '#111113';

  ctx.fillStyle = isDark ? '#2d3038' : '#f4f5f7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural grid aligned under the 52x7 matrix
  const padL = 112;
  const padR = 72;
  const padT = 66;
  const padB = 116;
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

  // Weekday labels on the left axis (Mon, Wed, Fri)
  const [mon, wed, fri] = UI_TEXT[lang].weekAxis;
  ctx.fillStyle = muted;
  ctx.font = '600 22px "JetBrains Mono", "Space Grotesk", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  [
    { row: 1.5, text: mon },
    { row: 3.5, text: wed },
    { row: 5.5, text: fri },
  ].forEach((r) => {
    ctx.fillText(r.text, padL - 22, padT + (r.row / 7) * gridH);
  });

  // Real 12-month timeline ticks along the front edge (bottom of deck)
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

  // Directional timeline arrow bar at bottom edge: PAST ─────────▶ TODAY
  const arrowY = canvas.height - 32;
  ctx.strokeStyle = muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL + 150, arrowY);
  ctx.lineTo(canvas.width - padR - 120, arrowY);
  ctx.stroke();

  // Arrow head pointing right toward TODAY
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

/**
 * Refined Architectural 3D GitHub Contribution Skyline.
 * - Minimalist monochrome ceramic/obsidian slender columns on an engraved calendar deck.
 * - Left = 12 months ago → Right = TODAY (with pulsing TODAY beacon + real month ticks baked onto the 3D deck).
 * - Fixed ergonomic 3/4 reading angle (no dizzy spinning), smooth 360° drag orbit + reset button,
 *   and exact calendar date raycast inspection HUD.
 */
export const GithubSkyline3D: React.FC<GithubSkyline3DProps> = ({
  weeks,
  username,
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
    const host = hostRef.current;
    if (!host || !weeks.length) return;

    const getSize = () => ({
      w: Math.max(260, host.clientWidth || 640),
      h: Math.max(200, host.clientHeight || 244),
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

    // Crisp orthographic-feel telephoto camera for clean architectural elevation
    const camera = new THREE.PerspectiveCamera(24, initSize.w / initSize.h, 0.1, 100);
    camera.position.set(0, 7.2, 16.5);
    camera.lookAt(0, 0.25, 0.15);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x9aa3b2, 1.02);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.25);
    keyLight.position.set(6, 14, 10);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce6ff, 0.48);
    fillLight.position.set(-10, 6, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffdfb0, 0.55);
    rimLight.position.set(2, 6, -10);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const cols = weeks.length;
    const rows = 7;
    const total = cols * rows;
    const spacingX = 0.285;
    const spacingZ = 0.31;
    const deckW = cols * spacingX + 1.6;
    const deckD = rows * spacingZ + 1.75;

    // Sleek slim architectural deck slab with calendar timeline texture on top face
    const initDark = document.documentElement.getAttribute('data-theme') === 'dark';
    let deckTex = createCalendarDeckTexture(cols, initDark, lang);
    const sideMat = new THREE.MeshStandardMaterial({
      color: initDark ? 0x262930 : 0xe4e6eb,
      roughness: 0.72,
      metalness: 0.12,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.85,
      metalness: 0.04,
    });
    const plinthGeo = new THREE.BoxGeometry(deckW, 0.14, deckD);
    const plinth = new THREE.Mesh(plinthGeo, [
      sideMat,
      sideMat,
      topMat,
      sideMat,
      sideMat,
      sideMat,
    ]);
    plinth.position.set(-0.1, -0.08, 0.16);
    root.add(plinth);

    const edgeGeo = new THREE.EdgesGeometry(plinthGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: initDark ? 0xffffff : 0x111113,
      transparent: true,
      opacity: initDark ? 0.14 : 0.1,
    });
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    edgeLines.position.copy(plinth.position);
    root.add(edgeLines);

    // Single GPU InstancedMesh: slender architectural monochrome columns (clean proportions!)
    const barGeo = new THREE.BoxGeometry(0.185, 1.0, 0.195);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.18,
    });
    const instanced = new THREE.InstancedMesh(barGeo, barMat, total);
    instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(instanced);

    const cells: {
      week: number;
      day: number;
      level: number;
      x: number;
      z: number;
      targetH: number;
      dateStr: string;
    }[] = [];

    for (let w = 0; w < cols; w++) {
      for (let d = 0; d < rows; d++) {
        const level = Math.max(0, Math.min(4, weeks[w]?.[d] ?? 0));
        const x = (w - (cols - 1) * 0.5) * spacingX;
        const z = (d - (rows - 1) * 0.5) * spacingZ - 0.12;
        const targetH =
          level === 0 ? 0.055 : 0.18 + level * 0.34 + (level === 4 ? 0.22 : 0);
        const dt = computeCellDate(cols, w, d);
        cells.push({
          week: w,
          day: d,
          level,
          x,
          z,
          targetH,
          dateStr: formatIsoDate(dt),
        });
      }
    }

    // Pulsing subtle TODAY beacon hovering cleanly above the latest day cell
    const lastCell = cells[cells.length - 1];
    const beaconGeo = new THREE.SphereGeometry(0.085, 14, 14);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf5b951 });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(lastCell.x, lastCell.targetH + 0.32, lastCell.z);
    root.add(beacon);

    // Refined monochrome architectural ramps (NO noisy yellow lego blocks!)
    const LIGHT_PALETTE = [
      new THREE.Color(0xe9ebef),
      new THREE.Color(0xc8cdd6),
      new THREE.Color(0x8c93a3),
      new THREE.Color(0x414652),
      new THREE.Color(0x14161c), // Obsidian architectural peak
    ];
    const DARK_PALETTE = [
      new THREE.Color(0x3f434e),
      new THREE.Color(0x5b6272),
      new THREE.Color(0x8c95a8),
      new THREE.Color(0xc8d0df),
      new THREE.Color(0xf6f8fc), // Luminous platinum peak
    ];
    const HOVER_COLOR = new THREE.Color(0xf5b951);

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-9, -9);

    // Fixed readable architectural angle: Left = Past → Right = Today (zero dizzy spin!)
    const DEFAULT_YAW = -0.14;
    const DEFAULT_PITCH = 0.22;
    let dragActive = false;
    let lastX = 0;
    let lastY = 0;
    let yaw = DEFAULT_YAW;
    let pitch = DEFAULT_PITCH;
    let velYaw = 0;
    let velPitch = 0;
    let hoveredIdx = -1;
    let lastHoverReport = -1;
    let lastThemeDark = initDark;
    let handledReset = resetReqRef.current;
    const startTime = performance.now();

    const applyColors = (isDark: boolean, activeIdx: number) => {
      const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
      sideMat.color.setHex(isDark ? 0x262930 : 0xe4e6eb);
      edgeMat.color.setHex(isDark ? 0xffffff : 0x111113);
      edgeMat.opacity = isDark ? 0.14 : 0.1;
      for (let i = 0; i < total; i++) {
        if (i === activeIdx) {
          instanced.setColorAt(i, HOVER_COLOR);
        } else {
          tmpColor.copy(palette[cells[i].level]);
          instanced.setColorAt(i, tmpColor);
        }
      }
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    };

    applyColors(initDark, -1);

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
      if (Math.abs(yaw - DEFAULT_YAW) > 0.12 || Math.abs(pitch - DEFAULT_PITCH) > 0.1) {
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
      if (hoveredIdx !== -1) {
        hoveredIdx = -1;
        lastHoverReport = -1;
        setHovered(null);
        applyColors(lastThemeDark, -1);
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
      const introT = Math.min(1, (now - startTime) / 900);

      // Rebuild deck texture smoothly if user toggles Light ↔ Dark Graphite
      if (isDark !== lastThemeDark) {
        lastThemeDark = isDark;
        const nextTex = createCalendarDeckTexture(cols, isDark, lang);
        topMat.map = nextTex;
        topMat.needsUpdate = true;
        deckTex.dispose();
        deckTex = nextTex;
        applyColors(isDark, hoveredIdx);
      }

      // Smoothly return to ergonomic default reading angle when Reset button is clicked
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

      // Subtle floating pulse on the TODAY beacon
      beacon.position.y = lastCell.targetH + 0.3 + Math.sin(t * 2.8) * 0.05;
      const bScale = 0.92 + Math.sin(t * 3.2) * 0.14;
      beacon.scale.setScalar(bScale);

      // Real 3D raycast hover detection across all 364 columns
      let nextHover = -1;
      if (!dragActive && pointer.x >= -1 && pointer.x <= 1 && pointer.y >= -1 && pointer.y <= 1) {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObject(instanced, false);
        if (hits.length > 0 && hits[0].instanceId !== undefined) {
          nextHover = hits[0].instanceId;
        }
      }

      if (nextHover !== hoveredIdx) {
        if (nextHover >= 0 && cells[nextHover]?.level >= 2) {
          sfx.tick(720 + cells[nextHover].level * 65, 0.012);
        }
        hoveredIdx = nextHover;
        applyColors(isDark, hoveredIdx);
        if (hoveredIdx !== lastHoverReport) {
          lastHoverReport = hoveredIdx;
          if (hoveredIdx >= 0) {
            const c = cells[hoveredIdx];
            setHovered({ dateStr: c.dateStr, day: c.day, level: c.level });
          } else {
            setHovered(null);
          }
        }
      }

      // Smooth chronological left-to-right rise wave + crisp hover lift
      for (let i = 0; i < total; i++) {
        const c = cells[i];
        const stagger = Math.max(0, Math.min(1, introT * 1.45 - (c.week / cols) * 0.45));
        const eased = 1 - Math.pow(1 - stagger, 3);
        const lift = i === hoveredIdx ? 0.28 : 0;
        const h = Math.max(0.035, c.targetH * eased + lift);
        dummy.position.set(c.x, h * 0.5 - 0.01, c.z);
        dummy.scale.set(i === hoveredIdx ? 1.24 : 1, h, i === hoveredIdx ? 1.24 : 1);
        dummy.updateMatrix();
        instanced.setMatrixAt(i, dummy.matrix);
      }
      instanced.instanceMatrix.needsUpdate = true;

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
      plinthGeo.dispose();
      sideMat.dispose();
      topMat.dispose();
      edgeGeo.dispose();
      edgeMat.dispose();
      barGeo.dispose();
      barMat.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      renderer.dispose();
      if (dom.parentElement === host) host.removeChild(dom);
    };
  }, [weeks, lang]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]/60">
      <div
        ref={hostRef}
        data-cursor="3D · ORBIT"
        className="h-[224px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[248px]"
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

      {/* Bottom directional hint + intensity legend */}
      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between gap-2">
        <span className="font-mono-ui truncate text-[9.5px] tracking-wide text-[var(--text-3)]">
          {ui.hint}
        </span>
        <span className="font-mono-ui hidden shrink-0 items-center gap-1 text-[9.5px] text-[var(--text-3)] sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          {ui.today}
        </span>
      </div>
    </div>
  );
};
