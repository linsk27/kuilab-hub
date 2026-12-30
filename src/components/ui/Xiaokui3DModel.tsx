import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import xiaokuiFallbackImg from '../../assets/xiaokui-cutout.png?inline';

export type Xiaokui3DPose = 'sit' | 'talk';
export type Xiaokui3DAction = 'idle' | 'talkCall' | 'talkGossip' | 'sitBack';

interface Xiaokui3DModelProps {
  pose?: Xiaokui3DPose;
  action?: Xiaokui3DAction;
  actionTick?: number;
  width: number;
  height: number;
  attentive?: boolean;
  onClickModel?: () => void;
  className?: string;
}

const RIGGED_MODEL_URL = '/models/xiaokui-rigged.glb?v=3';

/**
 * Real Skeletal-Rigged Three.js PBR 3D Xiaokui Companion.
 * - Powered by Mixamo 52-bone skeletal rig + `THREE.AnimationMixer` with silky crossfades
 *   between `sitting` (default seated idle) and `talking` (Talking On Phone animated performance).
 * - Additive real `mixamorigHead` bone look-at toward cursor (zero vertex warping, zero tearing).
 * - Full 360° damped drag-to-orbit + 3-point anime studio lighting.
 */
export const Xiaokui3DModel: React.FC<Xiaokui3DModelProps> = ({
  pose = 'sit',
  action = 'idle',
  actionTick = 0,
  width,
  height,
  attentive = false,
  onClickModel,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [fallback2D, setFallback2D] = useState(false);

  const stateRef = useRef({
    pose,
    action,
    actionTick,
    attentive,
    onClickModel,
  });
  stateRef.current.pose = pose;
  stateRef.current.action = action;
  stateRef.current.actionTick = actionTick;
  stateRef.current.attentive = attentive;
  stateRef.current.onClickModel = onClickModel;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isCompactMobile = width <= 130;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: isCompactMobile ? 'default' : 'high-performance',
      });
    } catch {
      setFallback2D(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactMobile ? 1.75 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setClearColor(0x000000, 0);

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();

    // Guard PMREM/RoomEnvironment: some mobile WebViews lack HalfFloat HDR render targets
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

    // 85mm-equivalent telephoto portrait lens prevents close-up perspective foreshortening
    const camera = new THREE.PerspectiveCamera(24, width / Math.max(1, height), 0.1, 40);
    camera.position.set(0, 0.98, 5.15);
    camera.lookAt(0, 0.92, 0);

    // 3-Point Anime Studio Lighting (balanced exposure for crisp white hair & facial details)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcad3e3, 0.84));

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.15);
    keyLight.position.set(2.4, 3.6, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce7ff, 0.56);
    fillLight.position.set(-2.6, 1.8, 2.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffcf7a, 0.98);
    rimLight.position.set(-1.2, 2.8, -3.2);
    scene.add(rimLight);

    // Soft radial contact shadow beneath Xiaokui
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
      opacity: 0.25,
    });
    const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.01;
    scene.add(shadowMesh);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let disposed = false;
    let mixer: THREE.AnimationMixer | null = null;
    let sitAction: THREE.AnimationAction | null = null;
    let talkAction: THREE.AnimationAction | null = null;
    let activeClip: Xiaokui3DPose = stateRef.current.pose;
    let loadedRoot: THREE.Object3D | null = null;
    let currentYOffset = stateRef.current.pose === 'sit' ? -0.02 : 0.0;
    let sitBlend = stateRef.current.pose === 'sit' ? 1 : 0;

    // Real Mixamo bones for cute forward-leaning seated posture, gentle foot-swing & cursor look-at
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

    const loader = new GLTFLoader();
    let retryTimer = 0;
    // Non-blocking slow-network safety: if 3D GLB takes > 4.5s on mobile 4G, reveal crisp 2D fallback
    // while keeping 3D download alive so 3D smoothly swaps in the instant it finishes!
    const slowNetTimer = window.setTimeout(() => {
      if (!disposed) setFallback2D(true);
    }, 4500);

    const loadRiggedModel = (attempt: number) => {
      loader.load(
        attempt === 0 ? RIGGED_MODEL_URL : `${RIGGED_MODEL_URL}&r=${attempt}`,
        (gltf) => {
          if (disposed) return;
          window.clearTimeout(slowNetTimer);
          const model = gltf.scene;

          // Model is already 1.70m tall, Y-up, facing +Z. Scale slightly to fill frame cleanly.
          model.scale.setScalar(1.06);

          model.traverse((obj) => {
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh || (obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              // Critical for animated SkinnedMeshes: prevent frustum culling from stale bind-pose bounds
              mesh.frustumCulled = false;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (std && 'envMapIntensity' in std) {
                  std.envMapIntensity = envTex ? 0.64 : 0.2;
                  if (std.roughness !== undefined) {
                    std.roughness = Math.max(0.45, Math.min(0.88, std.roughness));
                  }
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
          const sitClip =
            clips.find((c) => c.name.toLowerCase().includes('sit')) || clips[0] || null;
          const talkClip =
            clips.find((c) => c.name.toLowerCase().includes('talk')) || clips[1] || sitClip;

          if (sitClip) {
            sitAction = mixer.clipAction(sitClip);
            sitAction.setLoop(THREE.LoopRepeat, Infinity);
          }
          if (talkClip && talkClip !== sitClip) {
            talkAction = mixer.clipAction(talkClip);
            talkAction.setLoop(THREE.LoopRepeat, Infinity);
          }

          activeClip = stateRef.current.pose;
          const initialAction = activeClip === 'talk' ? talkAction || sitAction : sitAction;
          if (initialAction) {
            initialAction.reset().play();
            // Immediately evaluate pose frame 0 so there is never an A-Pose flash!
            mixer.update(0.016);
          }

          loadedRoot = model;
          pivot.add(model);
          setFallback2D(false);
          setLoaded(true);
        },
        undefined,
        (err) => {
          if (disposed) return;
          console.error(`Xiaokui 3D rigged GLB load error (attempt ${attempt + 1}):`, err);
          if (attempt < 2) {
            retryTimer = window.setTimeout(() => {
              if (!disposed) loadRiggedModel(attempt + 1);
            }, 900);
          } else {
            setFallback2D(true);
          }
        }
      );
    };
    loadRiggedModel(0);

    // Interactive 360° Drag Orbit + Cursor Look-At
    let dragActive = false;
    let dragMoved = false;
    let lastClientX = 0;
    let lastClientY = 0;
    let userYaw = 0;
    let userPitch = 0;
    let velYaw = 0;
    let velPitch = 0;
    let lastInteractTime = 0;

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
      }

      if (!dragActive) return;
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      if (Math.hypot(dx, dy) > 3) dragMoved = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;

      velYaw = dx * 0.016;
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
        stateRef.current.onClickModel?.();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) setFallback2D(true);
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
      const isAtt = stateRef.current.attentive;

      // Silky real-time skeletal crossfade between Sitting and Talking On Phone
      if (mixer && sitAction && talkAction && curPose !== activeClip) {
        const fromAct = activeClip === 'talk' ? talkAction : sitAction;
        const toAct = curPose === 'talk' ? talkAction : sitAction;
        toAct.reset();
        toAct.setEffectiveTimeScale(1);
        toAct.setEffectiveWeight(1);
        toAct.play();
        fromAct.crossFadeTo(toAct, 0.42, true);
        activeClip = curPose;
      }

      if (mixer) {
        mixer.update(dt);
      }

      const t = now * 0.001;
      smoothLook.x += (targetLook.x - smoothLook.x) * Math.min(1, dt * 6.5);
      smoothLook.y += (targetLook.y - smoothLook.y) * Math.min(1, dt * 6.5);

      const targetSitBlend = curPose === 'sit' ? 1 : 0;
      sitBlend += (targetSitBlend - sitBlend) * Math.min(1, dt * 4.5);

      // Counteract Mixamo Sitting.fbx's built-in ~31° slouch to restore graceful upright anime posture
      // with only a subtle cute forward tilt + gentle dangling foot swing (real skeletal bones!)
      if (sitBlend > 0.005) {
        const attLean = isAtt ? 0.04 : 0;
        const breathe = Math.sin(t * 2.1) * 0.012;

        if (bones.spine) {
          tmpEuler.set((-0.14 + attLean + breathe) * sitBlend, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.spine.quaternion.multiply(tmpQuat);
        }
        if (bones.spine1) {
          tmpEuler.set((-0.10 + attLean * 0.6 + breathe * 0.8) * sitBlend, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.spine1.quaternion.multiply(tmpQuat);
        }
        if (bones.neck) {
          tmpEuler.set(0.08 * sitBlend, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.neck.quaternion.multiply(tmpQuat);
        }
        if (bones.head) {
          const cuteTilt = (0.045 + Math.sin(t * 1.15) * 0.025) * sitBlend;
          tmpEuler.set(0.11 * sitBlend, 0, cuteTilt);
          tmpQuat.setFromEuler(tmpEuler);
          bones.head.quaternion.multiply(tmpQuat);
        }
        // Subtle playful alternating foot-swing while dangling over the input bar
        const swing = Math.sin(t * 2.2) * 0.075 * sitBlend;
        if (bones.leftLeg) {
          tmpEuler.set(swing, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.leftLeg.quaternion.multiply(tmpQuat);
        }
        if (bones.rightLeg) {
          tmpEuler.set(-swing * 0.85, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          bones.rightLeg.quaternion.multiply(tmpQuat);
        }
      }

      // Real skeletal head-bone cursor tracking (additive on top of animation, zero distortion)
      if (bones.head && !dragActive) {
        const lookScale = curPose === 'talk' ? 0.45 : 1.0;
        tmpEuler.set(
          (smoothLook.y * 0.12 + (isAtt ? 0.04 : 0)) * lookScale,
          smoothLook.x * 0.28 * lookScale,
          0
        );
        tmpQuat.setFromEuler(tmpEuler);
        bones.head.quaternion.multiply(tmpQuat);
      }

      if (!dragActive) {
        userYaw += velYaw;
        userPitch = Math.max(-0.36, Math.min(0.42, userPitch + velPitch));
        velYaw *= Math.pow(0.92, dt * 60);
        velPitch *= Math.pow(0.9, dt * 60);

        if (now - lastInteractTime > 4200) {
          userPitch *= Math.pow(0.94, dt * 60);
          const wrapped = Math.atan2(Math.sin(userYaw), Math.cos(userYaw));
          userYaw = wrapped * Math.pow(0.96, dt * 60);
        }
      }

      // Smoothly adjust vertical anchor between seated ledge and standing talking pose
      const targetYOffset = curPose === 'sit' ? -0.02 : -0.02;
      currentYOffset += (targetYOffset - currentYOffset) * Math.min(1, dt * 5.0);
      if (loadedRoot) {
        loadedRoot.position.y = currentYOffset;
      }

      // Slight cute 3/4 turn toward the Hero title & input area when sitting
      const idleYaw = -0.14 * sitBlend;
      pivot.rotation.y = userYaw + idleYaw + (dragActive ? 0 : smoothLook.x * 0.12);
      pivot.rotation.x = userPitch;

      // Hide floor contact shadow when perched on the command bar rim so nothing smudges the input box
      shadowMat.opacity = curPose === 'sit' ? 0 : 0.62;
      keyLight.position.x = 2.2 + smoothLook.x * 1.4;
      keyLight.position.y = 3.4 - smoothLook.y * 0.8;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.clearTimeout(slowNetTimer);
      window.clearTimeout(retryTimer);
      window.cancelAnimationFrame(rafId);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointercancel', onUp);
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
      {!loaded && fallback2D && (
        <button
          type="button"
          onClick={() => stateRef.current.onClickModel?.()}
          className="absolute inset-0 flex cursor-pointer items-end justify-center pb-5"
        >
          <img
            src={xiaokuiFallbackImg}
            alt="Xiaokui"
            className="h-[74%] w-auto object-contain drop-shadow-sm"
            draggable={false}
          />
        </button>
      )}
      {!loaded && !fallback2D && (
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
