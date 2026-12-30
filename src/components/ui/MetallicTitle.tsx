import React, { useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../../types/kui';

interface MetallicTitleProps {
  text?: string;
  theme: ThemeMode;
  className?: string;
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Real-time Liquid Brushed-Metal + Extruded 3D Bevel Chrome Fragment Shader
// Adapts smoothly between Pure White (obsidian-chrome + silver/champagne highlights)
// and Deep Graphite (liquid titanium-silver + warm copper-gold bevel reflections).
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_mask;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform float u_time;
uniform float u_dark;
uniform float u_sweep;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Smooth studio environment reflection map (chrome bands + warm copper/champagne studio strips)
vec3 studioEnv(vec3 R, float t, float darkMode) {
  float lon = atan(R.x, max(0.05, R.z));
  float lat = R.y;

  // Flowing liquid-metal horizon waves
  float wave1 = sin(lon * 3.1 + lat * 4.2 + t * 0.65);
  float wave2 = cos(lon * 5.2 - lat * 3.4 - t * 0.45);
  float liquid = 0.5 + 0.3 * wave1 + 0.2 * wave2;

  // Sharp studio softbox reflection bands
  float stripMain = smoothstep(0.32, 0.88, sin(lon * 2.4 + lat * 2.8 + t * 0.55) * 0.5 + 0.5);
  float stripHot = pow(max(0.0, sin(lon * 4.0 - lat * 5.0 + t * 0.8)), 6.0);
  float warmRim = smoothstep(-0.15, 0.65, -lat * 0.7 + sin(lon * 1.9 + t * 0.35) * 0.45);

  if (darkMode > 0.5) {
    // Deep Graphite theme: sculpted liquid titanium-chrome + dark obsidian reflection troughs + warm copper glint
    vec3 deepMetal = vec3(0.14, 0.16, 0.20);
    vec3 midSilver = vec3(0.58, 0.62, 0.70);
    vec3 pureChrome = vec3(0.98, 0.99, 1.00);
    vec3 warmCopper = vec3(0.92, 0.68, 0.45);

    vec3 col = mix(deepMetal, midSilver, smoothstep(0.12, 0.88, liquid));
    col = mix(col, pureChrome, pow(stripMain, 2.0) * 0.82);
    col = mix(col, warmCopper, warmRim * 0.42);
    col += pureChrome * stripHot * 0.48;
    return col;
  } else {
    // Pure White theme: sculptural obsidian-chrome + mirror-silver sweep + warm bronze bevel
    vec3 obsidian = vec3(0.07, 0.08, 0.10);
    vec3 gunmetal = vec3(0.24, 0.26, 0.31);
    vec3 mirrorSilver = vec3(0.74, 0.77, 0.83);
    vec3 warmBronze = vec3(0.72, 0.54, 0.37);

    vec3 col = mix(obsidian, gunmetal, liquid);
    col = mix(col, mirrorSilver, pow(stripMain, 2.2) * 0.72);
    col = mix(col, warmBronze, warmRim * 0.34);
    col += vec3(0.96, 0.97, 1.0) * stripHot * 0.32;
    return col;
  }
}

void main() {
  vec2 px = 1.0 / u_res;

  // Sample primary glyph + subtle 3D extruded bevel depth offsets
  vec4 centerSample = texture2D(u_mask, v_uv);
  float faceAlpha = centerSample.a;

  // Multi-tap 3D extrusion side-wall behind the letterface (shifted down-right)
  float extAlpha = 0.0;
  float extDepth = 0.0;
  for (int i = 1; i <= 5; i++) {
    float fi = float(i);
    vec2 off = vec2(-fi * 1.05, -fi * 1.35) * px;
    float s = texture2D(u_mask, v_uv + off).a;
    if (s > extAlpha) {
      extAlpha = s;
      extDepth = fi / 5.0;
    }
  }

  // Soft studio drop shadow slightly below extrusion
  float shadowA =
    (texture2D(u_mask, v_uv + vec2(-3.5, -5.5) * px).a +
     texture2D(u_mask, v_uv + vec2(-6.0, -8.0) * px).a) * 0.5;

  if (faceAlpha < 0.01 && extAlpha < 0.01 && shadowA < 0.01) {
    discard;
  }

  // Compute bevel surface normal from blurred distance channel (stored in R) + fine alpha gradient
  float dR = texture2D(u_mask, v_uv + vec2(2.2, 0.0) * px).r;
  float dL = texture2D(u_mask, v_uv - vec2(2.2, 0.0) * px).r;
  float dU = texture2D(u_mask, v_uv - vec2(0.0, 2.2) * px).r;
  float dD = texture2D(u_mask, v_uv + vec2(0.0, 2.2) * px).r;

  float gx = (dR - dL);
  float gy = (dD - dU);

  // Anisotropic brushed metal micro-grooves
  float brush = (noise(vec2(v_uv.x * 16.0, v_uv.y * 210.0)) - 0.5) * 0.09;
  float ripple = sin(v_uv.x * 11.0 + u_time * 1.05 + sin(v_uv.y * 6.0 - u_time * 0.6)) * 0.06;

  vec3 N = normalize(vec3(
    -gx * 3.2 + ripple + (u_mouse.x - 0.5) * 0.32,
    -gy * 3.2 + brush + (u_mouse.y - 0.5) * 0.22,
    0.72
  ));

  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 R = reflect(-V, N);

  vec3 metalCol = studioEnv(R, u_time, u_dark);

  // Interactive cursor-tracking specular studio spotlight
  vec2 delta = (v_uv - u_mouse) * vec2(u_res.x / max(1.0, u_res.y), 1.0);
  float dist = length(delta);
  vec3 L = normalize(vec3(u_mouse.x - v_uv.x, -(u_mouse.y - v_uv.y), 0.42));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 26.0) * exp(-dist * 1.45);

  // Bevel edge rim highlight (Fresnel-like sheen along letter contours)
  float edgeMask = clamp(length(vec2(gx, gy)) * 3.8, 0.0, 1.0);
  vec3 rimTint = u_dark > 0.5 ? vec3(1.0, 0.91, 0.78) : vec3(0.86, 0.88, 0.94);

  // Click / mount sheen sweep wave
  float sweepPos = mix(-0.35, 1.35, u_sweep);
  float sweepBand = exp(-pow((v_uv.x - sweepPos + (v_uv.y - 0.5) * 0.22) * 7.5, 2.0));

  metalCol += spec * (u_dark > 0.5 ? vec3(0.95, 0.92, 0.86) : vec3(0.92, 0.94, 1.0)) * 0.72;
  metalCol += rimTint * edgeMask * (u_dark > 0.5 ? 0.36 : 0.34);
  metalCol += vec3(1.0, 0.96, 0.90) * sweepBand * (u_dark > 0.5 ? 0.55 : 0.48) * step(0.001, u_sweep) * step(u_sweep, 0.999);

  // Extruded metallic side-wall color (darker warm-bronze / charcoal chrome)
  vec3 sideCol = u_dark > 0.5
    ? mix(vec3(0.42, 0.36, 0.31), vec3(0.16, 0.17, 0.21), extDepth)
    : mix(vec3(0.36, 0.32, 0.29), vec3(0.62, 0.65, 0.70), extDepth);

  // Ambient shadow under the extruded letter
  vec3 shadowCol = u_dark > 0.5 ? vec3(0.02, 0.02, 0.03) : vec3(0.08, 0.09, 0.12);
  float shadowStrength = u_dark > 0.5 ? 0.34 : 0.14;

  // Composite: shadow -> 3D extrusion side -> crisp metallic letter face
  vec3 outCol = shadowCol;
  float outA = shadowA * shadowStrength;

  float sideA = extAlpha * (1.0 - extDepth * 0.28);
  outCol = mix(outCol, sideCol, sideA);
  outA = max(outA, sideA * 0.92);

  outCol = mix(outCol, metalCol, faceAlpha);
  outA = max(outA, faceAlpha);

  gl_FragColor = vec4(outCol * outA, outA);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/**
 * Generates an offscreen RGBA glyph texture where:
 * - Alpha channel = razor-sharp crisp letterform mask
 * - Red channel   = softly blurred distance field for smooth 3D metallic bevel normals
 */
function buildGlyphMaskCanvas(
  text: string,
  width: number,
  height: number,
  fontSize: number,
  dpr: number
): HTMLCanvasElement {
  const w = Math.max(2, Math.round(width * dpr));
  const h = Math.max(2, Math.round(height * dpr));

  const sharp = document.createElement('canvas');
  sharp.width = w;
  sharp.height = h;
  const sctx = sharp.getContext('2d');

  const soft = document.createElement('canvas');
  soft.width = w;
  soft.height = h;
  const bctx = soft.getContext('2d');

  const fontSpec = `800 ${Math.round(fontSize * dpr)}px "Space Grotesk", "Inter", system-ui, -apple-system, sans-serif`;
  const baselineY = Math.round(h * 0.74);
  const startX = Math.round(4 * dpr);

  const drawTrackedText = (ctx: CanvasRenderingContext2D) => {
    ctx.font = fontSpec;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    const tracking = -0.04 * fontSize * dpr;
    let x = startX;
    for (const ch of text) {
      ctx.fillText(ch, x, baselineY);
      x += ctx.measureText(ch).width + tracking;
    }
  };

  if (sctx && bctx) {
    sctx.clearRect(0, 0, w, h);
    sctx.fillStyle = '#ffffff';
    drawTrackedText(sctx);

    bctx.clearRect(0, 0, w, h);
    bctx.fillStyle = '#ffffff';
    bctx.filter = `blur(${Math.max(2, Math.round(3.2 * dpr))}px)`;
    drawTrackedText(bctx);
    bctx.filter = 'none';

    const sharpImg = sctx.getImageData(0, 0, w, h);
    const softImg = bctx.getImageData(0, 0, w, h);
    const sd = sharpImg.data;
    const bd = softImg.data;
    for (let i = 0; i < sd.length; i += 4) {
      // R = smooth height/bevel profile, A = crisp glyph mask
      sd[i] = bd[i + 3];
      sd[i + 1] = bd[i + 3];
      sd[i + 2] = bd[i + 3];
    }
    sctx.putImageData(sharpImg, 0, 0);
  }

  return sharp;
}

export const MetallicTitle: React.FC<MetallicTitleProps> = ({
  text = 'KUI LAB',
  theme,
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);

  const themeRef = useRef(theme);
  themeRef.current = theme;

  const targetMouseRef = useRef({ x: 0.35, y: 0.38 });
  const smoothMouseRef = useRef({ x: 0.35, y: 0.38 });
  const sweepStartRef = useRef<number>(performance.now() + 120);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      setFallback(true);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      setFallback(true);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      setFallback(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    const uMask = gl.getUniformLocation(prog, 'u_mask');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uDark = gl.getUniformLocation(prog, 'u_dark');
    const uSweep = gl.getUniformLocation(prog, 'u_sweep');

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let pixelW = 1;
    let pixelH = 1;

    const rebuildTexture = () => {
      const rect = wrap.getBoundingClientRect();
      const cssW = Math.max(200, Math.round(rect.width));
      const isMobile = window.innerWidth < 640;
      const fontSize = isMobile ? 44 : 72;
      const cssH = isMobile ? 60 : 90;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      pixelW = Math.round(cssW * dpr);
      pixelH = Math.round(cssH * dpr);
      canvas.width = pixelW;
      canvas.height = pixelH;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      gl.viewport(0, 0, pixelW, pixelH);

      const maskCanvas = buildGlyphMaskCanvas(text, cssW, cssH, fontSize, dpr);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    };

    rebuildTexture();

    // Rebuild once web fonts finish loading for crisp Space Grotesk geometry
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!disposed) rebuildTexture();
      });
    }

    const onResize = () => rebuildTexture();
    window.addEventListener('resize', onResize);

    const onPointerMove = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
      targetMouseRef.current = {
        x: Math.max(-0.4, Math.min(1.4, nx)),
        y: Math.max(-0.6, Math.min(1.6, ny)),
      };
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let disposed = false;
    let rafId = 0;

    const render = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(render);
      if (document.hidden) return;

      // Smooth spring-like pointer tracking
      const sm = smoothMouseRef.current;
      const tm = targetMouseRef.current;
      sm.x += (tm.x - sm.x) * 0.08;
      sm.y += (tm.y - sm.y) * 0.08;

      const sweepElapsed = (now - sweepStartRef.current) / 950;
      const sweepVal = sweepElapsed >= 0 && sweepElapsed <= 1 ? sweepElapsed : 0;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uMask, 0);
      gl.uniform2f(uRes, pixelW, pixelH);
      gl.uniform2f(uMouse, sm.x, sm.y);
      gl.uniform1f(uTime, now * 0.001);
      gl.uniform1f(uDark, themeRef.current === 'dark' ? 1.0 : 0.0);
      gl.uniform1f(uSweep, sweepVal);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [text]);

  if (fallback) {
    return (
      <h1
        className={`bg-gradient-to-br from-[var(--text)] via-[var(--text-2)] to-[var(--text)] bg-clip-text text-4xl font-extrabold tracking-[-0.04em] text-transparent sm:text-[68px] sm:leading-[1.02] ${className}`}
      >
        {text}
      </h1>
    );
  }

  return (
    <div
      ref={wrapRef}
      data-cursor="SWEEP"
      onClick={() => {
        sweepStartRef.current = performance.now();
      }}
      title="Click to sweep liquid metallic light"
      className={`relative w-full cursor-pointer select-none ${className}`}
    >
      <h1 className="sr-only">{text}</h1>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="-ml-1 block h-[60px] w-full sm:h-[90px]"
      />
    </div>
  );
};
