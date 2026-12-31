import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ThemeMode } from '../../types/kui';

export type Xiaokui3DPose = 'sit' | 'talk' | 'run' | 'jump' | 'lay' | 'excited';
export type XiaokuiHitZone = 'head' | 'body' | 'feet';
export type Xiaokui3DAction =
  | 'idle'
  | 'headpat'
  | 'wave'
  | 'tickle'
  | 'twirl'
  | 'talkCall'
  | 'talkGossip'
  | 'sitBack'
  | 'excited'
  | 'jump'
  | 'run'
  | 'lay';

interface Xiaokui3DModelProps {
  pose?: Xiaokui3DPose;
  action?: Xiaokui3DAction;
  actionTick?: number;
  typingPulse?: number;
  theme?: ThemeMode;
  width: number;
  height: number;
  attentive?: boolean;
  /** Horizontal sprint facing direction when `pose === 'run'`: -1 = facing left, +1 = facing right */
  facingDir?: -1 | 0 | 1;
  onZoneInteract?: (zone: XiaokuiHitZone, kind: 'click' | 'dblclick' | 'rub') => void;
  onHoverZone?: (zone: XiaokuiHitZone | null) => void;
  className?: string;
}

const RIGGED_MODEL_URL = '/models/xiaokui-rigged.glb?v=6';

const POSE_FRAMING: Record<
  Xiaokui3DPose,
  { y: number; scale: number; yaw: number; pitch: number }
> = {
  sit: { y: -0.02, scale: 1.06, yaw: -0.14, pitch: -0.065 },
  talk: { y: 0.0, scale: 1.02, yaw: 0.0, pitch: 0.0 },
  excited: { y: -0.02, scale: 0.96, yaw: 0.0, pitch: 0.0 },
  jump: { y: -0.05, scale: 0.91, yaw: 0.0, pitch: 0.0 },
  run: { y: -0.01, scale: 0.97, yaw: 0.32, pitch: 0.0 },
  lay: { y: 0.44, scale: 0.86, yaw: 1.28, pitch: 0.14 },
};

interface ParticleSlot {
  angle: number;
  radius: number;
  y: number;
  speed: number;
  vx: number;
  vy: number;
  vz: number;
  burstLife: number;
}

/**
 * Interactive 3D Skeletal Xiaokui Companion (Three.js PBR + Anime Rim Shader).
 * - Mixamo 52-bone rig with smooth crossfades between `sitting` & `talking`.
 * - Layered procedural bone animation: upright anime posture, seated right-arm `wave`,
 *   happy `headpat` nod, playful `tickle` foot-kick, and real-time keystroke head-bob.
 * - True 3D Raycast hit zones (`head` / `body` / `feet`), hover head-rub detection,
 *   double-click 360° inertial twirl, theme-adaptive studio lighting + Fresnel rim glow,
 *   and depth-occluded 3D floating/bursting starlight motes.
 */
export const Xiaokui3DModel: React.FC<Xiaokui3DModelProps> = ({
  pose = 'sit',
  action = 'idle',
  actionTick = 0,
  typingPulse = 0,
  theme = 'light',
  width,
  height,
  attentive = false,
  facingDir = 0,
  onZoneInteract,
  onHoverZone,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  const stateRef = useRef({
    pose,
    action,
    actionTick,
    typingPulse,
    theme,
    attentive,
    facingDir,
    onZoneInteract,
    onHoverZone,
    gestureStart: 0,
    lastTypingPulse: 0,
    typingBob: 0,
    burstReq: 0,
    burstOriginY: 1.35,
  });

  stateRef.current.pose = pose;
  stateRef.current.theme = theme;
  stateRef.current.attentive = attentive;
  stateRef.current.facingDir = facingDir;
  stateRef.current.onZoneInteract = onZoneInteract;
  stateRef.current.onHoverZone = onHoverZone;

  useEffect(() => {
    if (actionTick > 0) {
      stateRef.current.action = action;
      stateRef.current.actionTick = actionTick;
      stateRef.current.gestureStart = performance.now();
      stateRef.current.burstReq += 1;
      stateRef.current.burstOriginY =
        action === 'headpat' ? 1.56 : action === 'tickle' ? 0.55 : 1.24;
    }
  }, [action, actionTick]);

  useEffect(() => {
    if (typingPulse > stateRef.current.lastTypingPulse) {
      stateRef.current.lastTypingPulse = typingPulse;
      stateRef.current.typingBob = Math.min(1, stateRef.current.typingBob + 0.65);
    }
  }, [typingPulse]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isCompactMobile = width <= 130;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    // Supersample at >= 2.5x on desktop (and >= 2.25x on compact/mobile) so 148x196 stays razor-sharp even on 1x DPR screens
    const dpr = window.devicePixelRatio || 1;
    const targetRatio = isCompactMobile
      ? Math.max(2.25, Math.min(dpr * 1.25, 3))
      : Math.max(2.5, Math.min(dpr * 1.5, 3.25));
    renderer.setPixelRatio(targetRatio);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = stateRef.current.theme === 'dark' ? 1.05 : 0.96;
    renderer.setClearColor(0x000000, 0);

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();

    // Guard PMREM/RoomEnvironment for mobile WebViews lacking HalfFloat render targets
    let pmrem: THREE.PMREMGenerator | null = null;
    let envTex: THREE.Texture | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
    } catch {
      pmrem?.dispose();
      pmrem = null;
      envTex = null;
    }

    // 85mm-equivalent telephoto portrait lens for crisp anime figurine proportions
    const camera = new THREE.PerspectiveCamera(24, width / Math.max(1, height), 0.1, 40);
    camera.position.set(0, 0.98, 5.15);
    camera.lookAt(0, 0.92, 0);

    // Theme-adaptive 3-point anime figurine lighting rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcad3e3, 0.84);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.15);
    keyLight.position.set(2.4, 3.6, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce7ff, 0.56);
    fillLight.position.set(-2.6, 1.8, 2.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffcf7a, 0.98);
    rimLight.position.set(-1.2, 2.8, -3.2);
    scene.add(rimLight);

    // Soft radial contact shadow (shown when standing/talking, hidden when perched on bar rim)
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 58);
      grad.addColorStop(0, 'rgba(15, 18, 26, 0.30)');
      grad.addColorStop(0.55, 'rgba(15, 18, 26, 0.10)');
      grad.addColorStop(1, 'rgba(15, 18, 26, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.01;
    scene.add(shadowMesh);

    const pivot = new THREE.Group();
    scene.add(pivot);

    // True 3D depth-occluded floating & bursting starlight motes around Xiaokui
    const PARTICLE_COUNT = 26;
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pctx = pCanvas.getContext('2d');
    if (pctx) {
      const g = pctx.createRadialGradient(32, 32, 1, 32, 32, 28);
      g.addColorStop(0, 'rgba(255, 250, 224, 1)');
      g.addColorStop(0.32, 'rgba(255, 214, 122, 0.85)');
      g.addColorStop(1, 'rgba(255, 198, 92, 0)');
      pctx.fillStyle = g;
      pctx.fillRect(0, 0, 64, 64);
    }
    const pTex = new THREE.CanvasTexture(pCanvas);
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    const pSlots: ParticleSlot[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      angle: (i / PARTICLE_COUNT) * Math.PI * 2,
      radius: 0.42 + (i % 5) * 0.075,
      y: 0.42 + ((i * 0.37) % 1.28),
      speed: 0.22 + (i % 4) * 0.08,
      vx: 0,
      vy: 0,
      vz: 0,
      burstLife: 0,
    }));
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      map: pTex,
      size: 0.13,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color(0xffd782),
    });
    const starfield = new THREE.Points(pGeo, pMat);
    pivot.add(starfield);

    // Fragment-only Japanese Anime Cel-Soft + Fresnel Rim uniform shared across skinned mesh materials
    const rimUniforms = {
      uRimColor: { value: new THREE.Color(0xffdfb0) },
      uRimStrength: { value: 0.22 },
      uIsDark: { value: stateRef.current.theme === 'dark' ? 1.0 : 0.0 },
    };

    let disposed = false;
    let mixer: THREE.AnimationMixer | null = null;
    const poseActions: Partial<Record<Xiaokui3DPose, THREE.AnimationAction>> = {};
    let activeClip: Xiaokui3DPose = stateRef.current.pose;
    let loadedRoot: THREE.Object3D | null = null;
    let skinnedMeshRef: THREE.Mesh | null = null;
    let currentYOffset = POSE_FRAMING[stateRef.current.pose].y;
    let currentScale = POSE_FRAMING[stateRef.current.pose].scale;
    let currentPoseYaw = POSE_FRAMING[stateRef.current.pose].yaw;
    let currentPosePitch = POSE_FRAMING[stateRef.current.pose].pitch;
    let sitBlend = stateRef.current.pose === 'sit' ? 1 : 0;
    let waveBlend = 0;

    // Real Mixamo bones for layered procedural character life
    const bones: {
      spine: THREE.Object3D | null;
      spine1: THREE.Object3D | null;
      neck: THREE.Object3D | null;
      head: THREE.Object3D | null;
      leftLeg: THREE.Object3D | null;
      rightLeg: THREE.Object3D | null;
    } = {
      spine: null,
      spine1: null,
      neck: null,
      head: null,
      leftLeg: null,
      rightLeg: null,
    };

    const tmpQuat = new THREE.Quaternion();
    const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
    const raycaster = new THREE.Raycaster();
    const ndcPointer = new THREE.Vector2();

    const loader = new GLTFLoader();
    let retryTimer = 0;

    const loadRiggedModel = (attempt: number) => {
      loader.load(
        attempt === 0 ? RIGGED_MODEL_URL : `${RIGGED_MODEL_URL}&r=${attempt}`,
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          model.scale.setScalar(1.06);

          model.traverse((obj) => {
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh || (obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.frustumCulled = false;
              skinnedMeshRef = mesh;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (std && 'envMapIntensity' in std) {
                  // Maximize anisotropic texture sharpness across albedo/normal/roughness maps
                  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                  for (const tex of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap]) {
                    if (tex) {
                      tex.anisotropy = maxAniso;
                      tex.minFilter = THREE.LinearMipmapLinearFilter;
                      tex.magFilter = THREE.LinearFilter;
                      tex.needsUpdate = true;
                    }
                  }
                  std.envMapIntensity = envTex ? 0.58 : 0.2;
                  if (std.roughness !== undefined) {
                    std.roughness = Math.max(0.46, Math.min(0.86, std.roughness));
                  }
                  // Pure fragment-only Japanese Anime Crisp Contrast + Fresnel Rim + Ink Edge (100% skinning-safe!)
                  std.onBeforeCompile = (shader) => {
                    shader.uniforms.uRimColor = rimUniforms.uRimColor;
                    shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
                    shader.uniforms.uIsDark = rimUniforms.uIsDark;
                    shader.fragmentShader = shader.fragmentShader
                      .replace(
                        '#include <common>',
                        `#include <common>
                        uniform vec3 uRimColor;
                        uniform float uRimStrength;
                        uniform float uIsDark;`
                      )
                      .replace(
                        '#include <dithering_fragment>',
                        `float kuiNdotV = max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
                        float kuiRim = pow(1.0 - kuiNdotV, 3.2);
                        // Gentle micro-contrast + vibrancy so anime eyes, lashes & outfit trim stay crisp
                        float kuiLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
                        vec3 kuiSat = mix(vec3(kuiLum), gl_FragColor.rgb, 1.09);
                        gl_FragColor.rgb = clamp((kuiSat - 0.5) * 1.05 + 0.5, 0.0, 1.0);
                        // Crisp thin anime ink contour at extreme grazing angles in Light mode
                        float kuiInk = smoothstep(0.20, 0.05, kuiNdotV) * (1.0 - uIsDark) * 0.26;
                        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.12, 0.13, 0.18), kuiInk);
                        // Silky golden/champagne studio rim highlight
                        gl_FragColor.rgb += uRimColor * kuiRim * uRimStrength;
                        #include <dithering_fragment>`
                      );
                  };
                  std.customProgramCacheKey = () => 'xiaokui-anime-cel-rim-v3';
                  std.needsUpdate = true;
                }
              }
            }
            if ((obj as THREE.Bone).isBone) {
              if (obj.name === 'mixamorigSpine') bones.spine = obj;
              else if (obj.name === 'mixamorigSpine1') bones.spine1 = obj;
              else if (obj.name === 'mixamorigNeck') bones.neck = obj;
              else if (obj.name === 'mixamorigHead') bones.head = obj;
              else if (obj.name === 'mixamorigLeftLeg') bones.leftLeg = obj;
              else if (obj.name === 'mixamorigRightLeg') bones.rightLeg = obj;
            }
          });

          mixer = new THREE.AnimationMixer(model);
          const clips = gltf.animations || [];
          const findClip = (needle: string) =>
            clips.find((c) => c.name.toLowerCase().includes(needle)) || null;

          const clipMap: Record<Xiaokui3DPose, THREE.AnimationClip | null> = {
            sit: findClip('sit') || clips[0] || null,
            talk: findClip('talk'),
            run: findClip('run'),
            jump: findClip('jump'),
            lay: findClip('lay'),
            excited: findClip('excit'),
          };

          (Object.keys(clipMap) as Xiaokui3DPose[]).forEach((key) => {
            const clip = clipMap[key];
            if (clip && mixer) {
              const act = mixer.clipAction(clip);
              act.setLoop(THREE.LoopRepeat, Infinity);
              poseActions[key] = act;
            }
          });

          activeClip = stateRef.current.pose;
          const initialAction = poseActions[activeClip] || poseActions.sit;
          if (initialAction) {
            initialAction.reset().play();
            mixer.update(0.016);
          }

          loadedRoot = model;
          pivot.add(model);
          setLoaded(true);
        },
        undefined,
        (err) => {
          if (disposed) return;
          console.error(`Xiaokui 3D rigged GLB load error (attempt ${attempt + 1}):`, err);
          if (attempt < 4) {
            retryTimer = window.setTimeout(() => {
              if (!disposed) loadRiggedModel(attempt + 1);
            }, 900 * (attempt + 1));
          }
        }
      );
    };
    loadRiggedModel(0);

    // Hit-zone resolver: uses real 3D raycast when available, with normalized vertical fallback
    const resolveHitZone = (clientX: number, clientY: number): XiaokuiHitZone => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) return 'body';

      const normY = (clientY - rect.top) / rect.height; // 0 = top, 1 = bottom
      if (skinnedMeshRef) {
        ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndcPointer, camera);
        const hits = raycaster.intersectObject(skinnedMeshRef, false);
        if (hits.length > 0) {
          const hitY = hits[0].point.y;
          if (hitY > 1.24) return 'head';
          if (hitY < 0.72) return 'feet';
          return 'body';
        }
      }
      if (normY < 0.42) return 'head';
      if (normY > 0.68) return 'feet';
      return 'body';
    };

    // Interactive 360° Drag Orbit + Head-Rub Gesture + Double-Click Twirl + Cursor Look-At
    let dragActive = false;
    let dragMoved = false;
    let lastClientX = 0;
    let lastClientY = 0;
    let userYaw = 0;
    let userPitch = 0;
    let velYaw = 0;
    let velPitch = 0;
    let lastInteractTime = 0;
    let lastClickTime = 0;
    let lastHoverZone: XiaokuiHitZone | null = null;
    let headRubAccum = 0;
    let lastRubX = 0;
    let lastRubTrigger = 0;
    let lastHandledBurst = 0;

    const targetLook = { x: 0, y: 0 };
    const smoothLook = { x: 0, y: 0 };

    const onDown = (e: PointerEvent) => {
      dragActive = true;
      dragMoved = false;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      velYaw = 0;
      velPitch = 0;
      lastInteractTime = performance.now();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 10) {
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.34;
        targetLook.x = Math.max(-1, Math.min(1, (e.clientX - cx) / 420));
        targetLook.y = Math.max(-1, Math.min(1, (e.clientY - cy) / 320));

        const inside =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;

        if (inside && !dragActive) {
          const z = resolveHitZone(e.clientX, e.clientY);
          if (z !== lastHoverZone) {
            lastHoverZone = z;
            stateRef.current.onHoverZone?.(z);
          }
          // Detect gentle head-rubbing gesture (moving back and forth over her head!)
          if (z === 'head') {
            if (lastRubX !== 0) {
              headRubAccum += Math.abs(e.clientX - lastRubX);
            }
            lastRubX = e.clientX;
            const now = performance.now();
            if (headRubAccum > 85 && now - lastRubTrigger > 2600) {
              headRubAccum = 0;
              lastRubTrigger = now;
              stateRef.current.onZoneInteract?.('head', 'rub');
            }
          } else {
            headRubAccum *= 0.8;
            lastRubX = 0;
          }
        } else if (!inside && lastHoverZone !== null) {
          lastHoverZone = null;
          headRubAccum = 0;
          lastRubX = 0;
          stateRef.current.onHoverZone?.(null);
        }
      }

      if (!dragActive) return;
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      if (Math.hypot(dx, dy) > 3) dragMoved = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;

      velYaw = dx * 0.017;
      velPitch = dy * 0.008;
      userYaw += velYaw;
      userPitch = Math.max(-0.36, Math.min(0.42, userPitch + velPitch));
      lastInteractTime = performance.now();
    };

    const onUp = (e: PointerEvent) => {
      if (!dragActive) return;
      dragActive = false;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (!dragMoved) {
        const now = performance.now();
        const zone = resolveHitZone(e.clientX, e.clientY);
        if (now - lastClickTime < 310) {
          lastClickTime = 0;
          stateRef.current.onZoneInteract?.(zone, 'dblclick');
        } else {
          lastClickTime = now;
          stateRef.current.onZoneInteract?.(zone, 'click');
        }
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    const dom = renderer.domElement;
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onUp);

    let rafId = 0;
    let lastNow = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      if (document.hidden) return;

      const curPose = stateRef.current.pose;
      const curAction = stateRef.current.action;
      const isAtt = stateRef.current.attentive;
      const isDark = stateRef.current.theme === 'dark';
      const gestureElapsed = (now - stateRef.current.gestureStart) / 1000;

      // Smoothly adapt studio lighting & Fresnel rim glow to Light/Dark theme + visitor local time-of-day
      const hour = new Date().getHours();
      const isLateNight = hour >= 22 || hour < 5;
      const isSunset = hour >= 17 && hour < 22;
      const isMorning = hour >= 5 && hour < 10;

      renderer.toneMappingExposure +=
        ((isDark ? 1.08 : 0.98) - renderer.toneMappingExposure) * Math.min(1, dt * 5);
      rimLight.intensity +=
        ((isDark ? 1.65 : isSunset ? 1.18 : 0.96) - rimLight.intensity) * Math.min(1, dt * 5);
      fillLight.intensity += ((isDark ? 0.78 : 0.56) - fillLight.intensity) * Math.min(1, dt * 5);
      hemiLight.intensity += ((isDark ? 0.92 : 0.84) - hemiLight.intensity) * Math.min(1, dt * 5);
      keyLight.color.lerp(
        isLateNight
          ? new THREE.Color(0xffe7c4) // Cozy warm desk-lamp glow late at night
          : isSunset
            ? new THREE.Color(0xffeed6)
            : isMorning
              ? new THREE.Color(0xfffaf0)
              : new THREE.Color(0xfff8ee),
        Math.min(1, dt * 3)
      );
      rimUniforms.uIsDark.value += ((isDark ? 1 : 0) - rimUniforms.uIsDark.value) * Math.min(1, dt * 6);
      rimUniforms.uRimStrength.value +=
        ((isDark ? 0.42 : isLateNight ? 0.24 : 0.16) - rimUniforms.uRimStrength.value) *
        Math.min(1, dt * 5);
      rimUniforms.uRimColor.value.lerp(
        isDark || isLateNight
          ? new THREE.Color(0xffd584)
          : isSunset
            ? new THREE.Color(0xffc994)
            : new THREE.Color(0xfff1d6),
        Math.min(1, dt * 5)
      );

      // Silky real-time skeletal crossfade across all 6 Mixamo mocap clips
      // Use a gentler 0.55s transition whenever entering or waking up from `lay` so posture never snaps abruptly
      if (mixer && curPose !== activeClip) {
        const fromAct = poseActions[activeClip] || poseActions.sit;
        const toAct = poseActions[curPose] || poseActions.sit;
        const fadeDur = curPose === 'lay' || activeClip === 'lay' ? 0.55 : 0.34;
        if (toAct && fromAct && toAct !== fromAct) {
          toAct.reset();
          toAct.setEffectiveTimeScale(1);
          toAct.setEffectiveWeight(1);
          toAct.play();
          fromAct.crossFadeTo(toAct, fadeDur, true);
        } else if (toAct) {
          toAct.reset().play();
        }
        activeClip = curPose;
      }

      if (mixer) {
        mixer.update(dt);
      }

      const t = now * 0.001;
      smoothLook.x += (targetLook.x - smoothLook.x) * Math.min(1, dt * 6.5);
      smoothLook.y += (targetLook.y - smoothLook.y) * Math.min(1, dt * 6.5);
      stateRef.current.typingBob *= Math.pow(0.84, dt * 60);

      const targetSitBlend = curPose === 'sit' ? 1 : 0;
      sitBlend += (targetSitBlend - sitBlend) * Math.min(1, dt * 4.5);

      const waveActive = curPose === 'sit' && curAction === 'wave' && gestureElapsed < 2.2;
      const headpatActive = curPose === 'sit' && curAction === 'headpat' && gestureElapsed < 2.4;
      const tickleActive = curPose === 'sit' && curAction === 'tickle' && gestureElapsed < 1.8;
      const celebrateActive = curPose === 'sit' && curAction === 'twirl' && gestureElapsed < 2.0;

      waveBlend += ((waveActive ? 1 : 0) - waveBlend) * Math.min(1, dt * 6.5);
      const headpatEnv = headpatActive
        ? Math.sin(Math.min(1, gestureElapsed / 2.4) * Math.PI)
        : 0;
      const tickleEnv = tickleActive
        ? Math.sin(Math.min(1, gestureElapsed / 1.8) * Math.PI)
        : 0;
      const celebrateEnv = celebrateActive
        ? Math.sin(Math.min(1, gestureElapsed / 2.0) * Math.PI)
        : 0;

      // Counteract Mixamo Sitting.fbx's built-in ~31° slouch + organic anatomical multi-bone gestures
      // (Zero forced shoulder/arm wrenching; zero robotic microwave turntable spinning!)
      if (sitBlend > 0.005) {
        const attLean = isAtt ? 0.045 : 0;
        const typeNod = stateRef.current.typingBob * 0.05;
        const breathe = Math.sin(t * 2.1) * 0.012;
        // Polite gentle greeting bow on `wave` + joyful rhythmic sway on `celebrate` (double-click)
        const greetBow = Math.sin(Math.min(1, gestureElapsed / 1.4) * Math.PI) * 0.14 * waveBlend;
        const happySway = Math.sin(gestureElapsed * 6.4) * 0.09 * celebrateEnv;

        if (bones.spine) {
          tmpEuler.set(
            (-0.21 + attLean + breathe + greetBow * 0.6 - tickleEnv * 0.07) * sitBlend,
            happySway * 1.15 * sitBlend,
            (Math.sin(t * 6.0) * 0.03 * headpatEnv + happySway * 0.55) * sitBlend
          );
          tmpQuat.setFromEuler(tmpEuler);
          bones.spine.quaternion.multiply(tmpQuat);
        }
        if (bones.spine1) {
          tmpEuler.set(
            (-0.14 + attLean * 0.6 + breathe * 0.8 + headpatEnv * 0.04 + greetBow * 0.5) * sitBlend,
            happySway * 0.8 * sitBlend,
            0
          );
          tmpQuat.setFromEuler(tmpEuler);
          bones.spine1.quaternion.multiply(tmpQuat);
        }
        if (bones.neck) {
          tmpEuler.set((0.03 + typeNod * 0.5 + greetBow * 0.35) * sitBlend, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.neck.quaternion.multiply(tmpQuat);
        }
        if (bones.head) {
          const patNod = Math.sin(gestureElapsed * 8.5) * 0.09 * headpatEnv;
          const patTilt = Math.cos(gestureElapsed * 4.5) * 0.14 * headpatEnv;
          const greetTilt = Math.sin(gestureElapsed * 3.8) * 0.11 * waveBlend;
          const happyTilt = Math.sin(gestureElapsed * 6.4) * 0.15 * celebrateEnv;
          const cuteTilt =
            (0.045 + Math.sin(t * 1.15) * 0.025) * sitBlend + patTilt + greetTilt + happyTilt;
          tmpEuler.set(
            (0.04 + typeNod + patNod + greetBow * 0.45 - tickleEnv * 0.08) * sitBlend,
            happySway * 1.2 * sitBlend,
            cuteTilt
          );
          tmpQuat.setFromEuler(tmpEuler);
          bones.head.quaternion.multiply(tmpQuat);
        }

        // Playful alternating foot-swing (joyful bounce on double-click / headpat / tickle / typing!)
        const swingFreq =
          tickleEnv > 0.1 ? 10.5 : celebrateEnv > 0.1 ? 7.2 : headpatEnv > 0.1 ? 5.6 : 2.2;
        const swingAmp =
          0.075 +
          headpatEnv * 0.14 +
          celebrateEnv * 0.18 +
          tickleEnv * 0.24 +
          waveBlend * 0.08 +
          stateRef.current.typingBob * 0.09;
        const swing = Math.sin(t * swingFreq) * swingAmp * sitBlend;
        if (bones.leftLeg) {
          tmpEuler.set(swing, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.leftLeg.quaternion.multiply(tmpQuat);
        }
        if (bones.rightLeg) {
          tmpEuler.set(-swing * 0.88, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.rightLeg.quaternion.multiply(tmpQuat);
        }
      }

      // Real skeletal head-bone cursor tracking
      if (bones.head && !dragActive) {
        const lookScale =
          curPose === 'sit' ? 1.0 : curPose === 'lay' ? 0.12 : curPose === 'run' ? 0.3 : 0.45;
        tmpEuler.set(
          (smoothLook.y * 0.12 + (isAtt ? 0.05 : 0)) * lookScale,
          smoothLook.x * 0.28 * lookScale,
          0
        );
        tmpQuat.setFromEuler(tmpEuler);
        bones.head.quaternion.multiply(tmpQuat);
      }

      // Inertial Drag Spin & Elastic Return
      if (!dragActive) {
        userYaw += velYaw;
        userPitch = Math.max(-0.36, Math.min(0.42, userPitch + velPitch));
        velYaw *= Math.pow(0.92, dt * 60);
        velPitch *= Math.pow(0.9, dt * 60);

        if (now - lastInteractTime > 3800) {
          userPitch *= Math.pow(0.94, dt * 60);
          const wrapped = Math.atan2(Math.sin(userYaw), Math.cos(userYaw));
          userYaw = wrapped * Math.pow(0.96, dt * 60);
        }
      }

      const frame = POSE_FRAMING[curPose] || POSE_FRAMING.sit;
      const runDir = stateRef.current.facingDir;
      // When physically running left (-1) or right (+1) across the bar, turn Xiaokui cleanly in stride direction!
      const targetPoseYaw =
        curPose === 'run' && runDir !== 0 ? runDir * 1.34 : frame.yaw;
      const bounceHop = celebrateActive
        ? Math.abs(Math.sin(gestureElapsed * Math.PI * 2)) * 0.085 * celebrateEnv
        : 0;
      const targetYOffset = frame.y + tickleEnv * 0.035 + bounceHop;
      const isLayTransition = curPose === 'lay' || Math.abs(currentPoseYaw - targetPoseYaw) > 0.7;
      const lerpAlpha = Math.min(1, dt * (isLayTransition ? 4.8 : 7.5));
      currentYOffset += (targetYOffset - currentYOffset) * lerpAlpha;
      currentScale += (frame.scale - currentScale) * lerpAlpha;
      currentPoseYaw += (targetPoseYaw - currentPoseYaw) * Math.min(1, dt * (curPose === 'run' ? 10.5 : 5.5));
      currentPosePitch += (frame.pitch - currentPosePitch) * lerpAlpha;

      if (loadedRoot) {
        loadedRoot.position.y = currentYOffset;
        loadedRoot.scale.setScalar(currentScale);
      }

      const idleYaw = currentPoseYaw + Math.sin(gestureElapsed * 6.4) * 0.22 * celebrateEnv;
      const cursorLookYaw = curPose === 'run' ? 0 : dragActive ? 0 : smoothLook.x * 0.12;
      pivot.rotation.y = userYaw + idleYaw + cursorLookYaw;
      pivot.rotation.x = userPitch + currentPosePitch;

      // Update 3D Starlight Motes (ambient gentle orbit + burst physics on interactions!)
      if (stateRef.current.burstReq !== lastHandledBurst) {
        lastHandledBurst = stateRef.current.burstReq;
        const originY = stateRef.current.burstOriginY;
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const s = pSlots[i];
          const a = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.35;
          const spd = 0.55 + Math.random() * 0.75;
          s.vx = Math.cos(a) * spd;
          s.vy = 0.45 + Math.random() * 0.85;
          s.vz = Math.sin(a) * spd;
          s.burstLife = 1.0;
          pPositions[i * 3] = Math.cos(a) * 0.14;
          pPositions[i * 3 + 1] = originY + (Math.random() - 0.5) * 0.12;
          pPositions[i * 3 + 2] = Math.sin(a) * 0.14;
        }
      }

      let anyBurst = false;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const s = pSlots[i];
        if (s.burstLife > 0.01) {
          anyBurst = true;
          s.burstLife = Math.max(0, s.burstLife - dt * 1.15);
          pPositions[i * 3] += s.vx * dt;
          pPositions[i * 3 + 1] += s.vy * dt;
          pPositions[i * 3 + 2] += s.vz * dt;
          s.vx *= Math.pow(0.92, dt * 60);
          s.vz *= Math.pow(0.92, dt * 60);
          s.vy -= 0.42 * dt;
        } else {
          s.angle += s.speed * dt;
          const r = s.radius + Math.sin(t * 1.2 + i) * 0.04;
          pPositions[i * 3] = Math.cos(s.angle) * r;
          pPositions[i * 3 + 1] = s.y + Math.sin(t * 1.4 + i * 0.7) * 0.06;
          pPositions[i * 3 + 2] = Math.sin(s.angle) * r;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pMat.opacity = anyBurst ? 0.92 : isDark ? 0.58 : 0.32;
      pMat.size = anyBurst ? 0.17 : 0.11;

      shadowMat.opacity = curPose === 'sit' ? 0 : 0.62;
      keyLight.position.x = 2.2 + smoothLook.x * 1.4;
      keyLight.position.y = 3.4 - smoothLook.y * 0.8;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      window.cancelAnimationFrame(rafId);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointercancel', onUp);
      pGeo.dispose();
      pMat.dispose();
      pTex.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      envTex?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      if (dom.parentElement === host) host.removeChild(dom);
    };
  }, [width, height]);

  return (
    <div
      style={{ width: `${width}px`, height: `${height}px` }}
      className={`relative cursor-grab select-none active:cursor-grabbing ${className}`}
    >
      <div
        ref={hostRef}
        className={`h-full w-full transition-opacity duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {!loaded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[44%] flex justify-center"
        >
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400/70" />
        </div>
      )}
    </div>
  );
};
