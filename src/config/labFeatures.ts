/**
 * Modular Feature Flags for the 5 Experimental 3D & Craft Upgrades.
 * Toggle any flag to `false` to cleanly disable/rollback an individual feature.
 */
export const LAB_FEATURES = {
  /** 1. About Page: 3D Verlet Physics Swinging Lanyard Pass (flippable) */
  LANYARD_PASS: true,
  /** 2. Site-wide Lenis-style damped wheel inertia + Work cover scroll parallax */
  SMOOTH_SCROLL_PARALLAX: true,
  /** 3. Play Page: Interactive WebGL Fluid / Neural Shader Lab + Live Backdrop sync */
  FLUID_SHADER_LAB: true,
  /** 4. Desktop Global: Smart Context Cursor Pill (ENTER / ORBIT / READ / MORPH / DRAG) */
  CONTEXT_CURSOR: true,
  /** 5. Global Toggleable Easter Egg: Draggable 3D Liquid Glass Optical Refraction Lens (disabled per user feedback) */
  LIQUID_GLASS_LENS: false,
  /** 6. Home Hero: Perched Flagship Xiaokui Interactive Mascot Companion */
  XIAOKUI_MASCOT: true,
  /** 7. Global Theme Toggle: Native View Transitions Circular Ripple Wave */
  THEME_RIPPLE: true,
  /** 8. Work → GitHub: Interactive 3D Contribution City Skyline (InstancedMesh) */
  GITHUB_SKYLINE_3D: true,
} as const;
