import React, { useEffect, useRef } from 'react';
import { Check, Layers, RotateCcw, Sparkles } from 'lucide-react';
import type { LangCode, ThemeMode } from '../../types/kui';
import {
  DEFAULT_FLUID_CONFIG,
  mountFluidShader,
  type FluidPreset,
  type FluidShaderConfig,
  type FluidShaderController,
} from '../../utils/fluidShader';
import { sfx } from '../../utils/sfx';

interface FluidShaderLabProps {
  theme: ThemeMode;
  lang: LangCode;
  config: FluidShaderConfig;
  isLiveBackdrop: boolean;
  onChangeConfig: (next: FluidShaderConfig) => void;
  onApplyAsBackdrop: (enable: boolean) => void;
}

const LAB_COPY: Record<
  LangCode,
  {
    presets: Record<FluidPreset, string>;
    speed: string;
    warp: string;
    gloss: string;
    applyBg: string;
    activeBg: string;
    reset: string;
    hint: string;
  }
> = {
  zh: {
    presets: { mercury: '液态水银', neural: '神经噪波', gravity: '引力星云' },
    speed: '流速 Speed',
    warp: '扭曲 Warp',
    gloss: '光泽 Gloss',
    applyBg: '设为全站动态背景',
    activeBg: '已设为全站背景（点击还原）',
    reset: '重置参数',
    hint: '移动或按住鼠标拨动 WebGL 流体场',
  },
  en: {
    presets: { mercury: 'Liquid Mercury', neural: 'Neural Noise', gravity: 'Gravity Well' },
    speed: 'Speed',
    warp: 'Warp',
    gloss: 'Gloss',
    applyBg: 'Use as Site Backdrop',
    activeBg: 'Active Site Backdrop (Reset)',
    reset: 'Reset',
    hint: 'Move pointer across canvas to stir the WebGL fluid field',
  },
  ja: {
    presets: { mercury: '液体水銀', neural: 'ニューラル波', gravity: '重力星雲' },
    speed: '速度',
    warp: '歪み',
    gloss: '光沢',
    applyBg: 'サイト背景に適用',
    activeBg: '背景に適用中（解除）',
    reset: 'リセット',
    hint: 'カーソルを動かして WebGL 流体場を操作',
  },
  fr: {
    presets: { mercury: 'Mercure liquide', neural: 'Bruit neuronal', gravity: 'Gravité' },
    speed: 'Vitesse',
    warp: 'Distorsion',
    gloss: 'Brillance',
    applyBg: 'Appliquer en fond du site',
    activeBg: 'Actif en fond (Réinitialiser)',
    reset: 'Réinitialiser',
    hint: 'Déplacez le curseur pour agiter le champ fluide WebGL',
  },
};

export const FluidShaderLab: React.FC<FluidShaderLabProps> = ({
  theme,
  lang,
  config,
  isLiveBackdrop,
  onChangeConfig,
  onApplyAsBackdrop,
}) => {
  const ui = LAB_COPY[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<FluidShaderController | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = mountFluidShader(canvas, config, theme === 'dark', false);
    ctrlRef.current = ctrl;
    return () => {
      ctrl?.dispose();
      ctrlRef.current = null;
    };
    // Mount once; updates flow through ctrl.updateConfig below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ctrlRef.current?.updateConfig(config, theme === 'dark', false);
  }, [config, theme]);

  const presets: FluidPreset[] = ['mercury', 'neural', 'gravity'];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 8-col Live WebGL Interactive Fluid Canvas */}
      <div className="kui-panel relative overflow-hidden rounded-2xl lg:col-span-8">
        <canvas
          ref={canvasRef}
          data-cursor="STIR"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            ctrlRef.current?.setMouse(
              (e.clientX - rect.left) / Math.max(1, rect.width),
              (e.clientY - rect.top) / Math.max(1, rect.height)
            );
          }}
          className="block h-[320px] w-full cursor-crosshair sm:h-[420px]"
        />

        <div className="pointer-events-none absolute left-3.5 top-3.5 flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-solid)]/80 px-3 py-1 backdrop-blur-md">
          <Sparkles className="h-3 w-3 text-amber-400" />
          <span className="font-mono-ui text-[10px] tracking-[0.14em] text-[var(--text)]">
            GLSL · {ui.presets[config.preset].toUpperCase()}
          </span>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3.5 rounded-full border border-[var(--border)] bg-[var(--surface-solid)]/75 px-3 py-1 backdrop-blur-md">
          <span className="font-mono-ui text-[10px] text-[var(--text-2)]">{ui.hint}</span>
        </div>
      </div>

      {/* Right 4-col Sculpted Monochrome Parameter Rack */}
      <div className="kui-panel flex flex-col justify-between gap-5 rounded-2xl p-5 lg:col-span-4">
        <div className="space-y-5">
          {/* Preset Selector */}
          <div className="space-y-2">
            <div className="font-mono-ui flex items-center justify-between text-[10.5px] tracking-[0.14em] text-[var(--text-3)]">
              <span>SHADER PRESET</span>
              <span>WEBGL 60FPS</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {presets.map((p) => {
                const active = config.preset === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      sfx.tick(700, 0.022);
                      onChangeConfig({ ...config, preset: p });
                    }}
                    className={`cursor-pointer rounded-xl border px-2 py-2 text-center text-[11.5px] font-medium transition ${
                      active
                        ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                        : 'border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                    }`}
                  >
                    {ui.presets[p]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real-time Sliders */}
          <div className="space-y-4">
            {[
              {
                key: 'speed' as const,
                label: ui.speed,
                min: 0.25,
                max: 2.2,
                step: 0.05,
                val: config.speed,
              },
              {
                key: 'warp' as const,
                label: ui.warp,
                min: 0.4,
                max: 2.4,
                step: 0.05,
                val: config.warp,
              },
              {
                key: 'gloss' as const,
                label: ui.gloss,
                min: 0.3,
                max: 1.6,
                step: 0.05,
                val: config.gloss,
              },
            ].map((s) => (
              <label key={s.key} className="block space-y-1.5">
                <div className="font-mono-ui flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-2)]">{s.label}</span>
                  <span className="text-[var(--text)]">{s.val.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={s.val}
                  onChange={(e) =>
                    onChangeConfig({ ...config, [s.key]: parseFloat(e.target.value) })
                  }
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--text)]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Apply as Site-Wide Live Backdrop + Reset */}
        <div className="space-y-2 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => {
              sfx.tick(isLiveBackdrop ? 620 : 780, 0.028);
              onApplyAsBackdrop(!isLiveBackdrop);
            }}
            className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-medium transition ${
              isLiveBackdrop
                ? 'border border-[var(--border-strong)] bg-[var(--surface-solid)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
                : 'bg-[var(--invert-bg)] text-[var(--invert-text)] hover:opacity-90'
            }`}
          >
            {isLiveBackdrop ? (
              <Check className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Layers className="h-3.5 w-3.5" />
            )}
            <span>{isLiveBackdrop ? ui.activeBg : ui.applyBg}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.tick(640, 0.02);
              onChangeConfig(DEFAULT_FLUID_CONFIG);
            }}
            className="font-mono-ui flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] py-2 text-[11px] text-[var(--text-3)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{ui.reset}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
