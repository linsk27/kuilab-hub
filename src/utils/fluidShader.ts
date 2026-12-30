export type FluidPreset = 'mercury' | 'neural' | 'gravity';

export interface FluidShaderConfig {
  preset: FluidPreset;
  speed: number;
  warp: number;
  gloss: number;
}

export const DEFAULT_FLUID_CONFIG: FluidShaderConfig = {
  preset: 'mercury',
  speed: 1.0,
  warp: 1.25,
  gloss: 1.0,
};

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Lightweight real-time WebGL Fragment Shader supporting 3 interactive presets:
// 0 = Liquid Mercury (chrome ripples + Fresnel reflections)
// 1 = Neural Noise (domain-warped FBM synaptic filaments)
// 2 = Gravity Well (orbital contour rings bending toward pointer)
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform float u_time;
uniform float u_preset;
uniform float u_warp;
uniform float u_gloss;
uniform float u_dark;
uniform float u_subtle;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(u_res.x / max(1.0, u_res.y), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;
  float dist = length(uv - m);
  float t = u_time;

  // Interactive cursor fluid stir displacement
  vec2 dir = (uv - m) / (dist + 0.18);
  float wake = exp(-dist * 3.4) * 0.24 * u_warp;
  vec2 p = uv * (1.8 + u_warp * 0.65) + dir * wake;

  float field = 0.0;
  float accent = 0.0;

  if (u_preset < 0.5) {
    // Preset 0: Liquid Mercury
    vec2 q = vec2(fbm(p + vec2(0.0, t * 0.22)), fbm(p + vec2(4.2, -t * 0.18)));
    vec2 r = vec2(
      fbm(p + q * (1.6 * u_warp) + vec2(1.7, 9.2) + t * 0.15),
      fbm(p + q * (1.6 * u_warp) + vec2(8.3, 2.8) - t * 0.14)
    );
    float f = fbm(p + r * (1.4 * u_warp));
    float spec = pow(smoothstep(0.45, 0.92, f), 2.4) * u_gloss;
    field = clamp(f * 0.85 + spec * 0.45, 0.0, 1.0);
    accent = pow(max(0.0, sin(r.x * 7.5 + t * 0.9)), 4.0) * 0.55 * u_gloss;
  } else if (u_preset < 1.5) {
    // Preset 1: Neural Noise (synaptic filaments)
    float n1 = fbm(p * 1.35 + vec2(t * 0.18, -t * 0.14));
    float n2 = fbm(p * 2.1 + vec2(n1 * 2.2 * u_warp, -n1 * 1.8));
    float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
    float filament = pow(clamp(ridge, 0.0, 1.0), 3.4) * u_gloss;
    field = clamp(n1 * 0.45 + filament * 0.72, 0.0, 1.0);
    accent = filament * smoothstep(0.55, 0.0, dist) * 0.9 + filament * 0.35;
  } else {
    // Preset 2: Gravity Contours (orbital rings pulled by cursor)
    vec2 g = uv - m * 0.82;
    float rDist = length(g);
    float angle = atan(g.y, g.x);
    float swirl = fbm(vec2(rDist * 3.2 - t * 0.45, angle * 1.6 + t * 0.25)) * u_warp * 0.65;
    float rings = sin((rDist * 14.0 + swirl * 4.5 - t * 1.4)) * 0.5 + 0.5;
    float contour = pow(rings, 4.0) * exp(-rDist * 1.15) * u_gloss;
    float core = exp(-rDist * 4.5) * 0.85;
    field = clamp(contour * 0.78 + core * 0.55 + swirl * 0.18, 0.0, 1.0);
    accent = (core + contour * 0.65) * 0.75;
  }

  vec3 col;
  if (u_dark > 0.5) {
    vec3 base = vec3(0.16, 0.17, 0.20);
    vec3 mid = vec3(0.36, 0.39, 0.46);
    vec3 hi = vec3(0.92, 0.94, 0.98);
    vec3 gold = vec3(0.94, 0.76, 0.48);
    col = mix(base, mid, smoothstep(0.1, 0.65, field));
    col = mix(col, hi, smoothstep(0.58, 0.98, field) * 0.82);
    col = mix(col, gold, clamp(accent * 0.42, 0.0, 0.65));
  } else {
    vec3 base = vec3(0.97, 0.97, 0.98);
    vec3 mid = vec3(0.76, 0.79, 0.84);
    vec3 ink = vec3(0.16, 0.18, 0.22);
    vec3 bronze = vec3(0.82, 0.58, 0.24);
    col = mix(base, mid, smoothstep(0.14, 0.62, field));
    col = mix(col, ink, smoothstep(0.58, 0.96, field) * 0.62);
    col = mix(col, bronze, clamp(accent * 0.36, 0.0, 0.55));
  }

  float alpha = u_subtle > 0.5 ? (u_dark > 0.5 ? 0.36 : 0.28) : 1.0;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

export interface FluidShaderController {
  updateConfig: (cfg: FluidShaderConfig, dark: boolean, subtle: boolean) => void;
  setMouse: (nx: number, ny: number) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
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

export function mountFluidShader(
  canvas: HTMLCanvasElement,
  initial: FluidShaderConfig,
  initialDark: boolean,
  initialSubtle: boolean
): FluidShaderController | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const aPos = gl.getAttribLocation(prog, 'a_pos');
  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uPreset = gl.getUniformLocation(prog, 'u_preset');
  const uWarp = gl.getUniformLocation(prog, 'u_warp');
  const uGloss = gl.getUniformLocation(prog, 'u_gloss');
  const uDark = gl.getUniformLocation(prog, 'u_dark');
  const uSubtle = gl.getUniformLocation(prog, 'u_subtle');

  let cfg = { ...initial };
  let isDark = initialDark;
  let isSubtle = initialSubtle;
  let isPaused = false;
  let targetMouse = { x: 0.5, y: 0.5 };
  let smoothMouse = { x: 0.5, y: 0.5 };
  let simTime = 0;
  let lastNow = performance.now();
  let disposed = false;
  let rafId = 0;

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, isSubtle ? 1.0 : 1.5);
    const w = Math.max(2, Math.round(rect.width * dpr));
    const h = Math.max(2, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };

  syncSize();
  const ro = new ResizeObserver(syncSize);
  ro.observe(canvas);

  const render = (now: number) => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(render);
    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    if (document.hidden || isPaused) return;

    syncSize();
    simTime += dt * cfg.speed;
    smoothMouse.x += (targetMouse.x - smoothMouse.x) * 0.08;
    smoothMouse.y += (targetMouse.y - smoothMouse.y) * 0.08;

    const presetIdx = cfg.preset === 'mercury' ? 0 : cfg.preset === 'neural' ? 1 : 2;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMouse, smoothMouse.x, 1.0 - smoothMouse.y);
    gl.uniform1f(uTime, simTime);
    gl.uniform1f(uPreset, presetIdx);
    gl.uniform1f(uWarp, cfg.warp);
    gl.uniform1f(uGloss, cfg.gloss);
    gl.uniform1f(uDark, isDark ? 1.0 : 0.0);
    gl.uniform1f(uSubtle, isSubtle ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  rafId = window.requestAnimationFrame(render);

  return {
    updateConfig(nextCfg, dark, subtle) {
      cfg = { ...nextCfg };
      isDark = dark;
      isSubtle = subtle;
    },
    setMouse(nx, ny) {
      targetMouse = {
        x: Math.max(0, Math.min(1, nx)),
        y: Math.max(0, Math.min(1, ny)),
      };
    },
    setPaused(p) {
      isPaused = p;
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
