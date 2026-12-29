import React, { useState } from 'react';

interface Spark {
  id: number;
  tx: number;
  ty: number;
  size: number;
}

interface ParticleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

/**
 * Monochrome micro-particle burst button (KokonutUI style).
 * Emits 10 crisp monochrome sparks on click via GPU CSS animation (zero canvas).
 */
export const ParticleButton: React.FC<ParticleButtonProps> = ({
  children,
  onClick,
  className = '',
  disabled,
  ...rest
}) => {
  const [sparks, setSparks] = useState<Spark[]>([]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      const baseId = Date.now() + Math.random();
      const burst: Spark[] = Array.from({ length: 10 }, (_, i) => {
        const ang = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = 20 + Math.random() * 18;
        return {
          id: baseId + i,
          tx: Math.round(Math.cos(ang) * dist),
          ty: Math.round(Math.sin(ang) * dist),
          size: i % 2 === 0 ? 4 : 3,
        };
      });
      setSparks(burst);
      window.setTimeout(() => setSparks([]), 520);
    }
    onClick?.(e);
  };

  return (
    <button
      {...rest}
      disabled={disabled}
      onClick={handleClick}
      className={`relative overflow-visible ${className}`}
    >
      {children}
      {sparks.length > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
        >
          {sparks.map((s) => (
            <span
              key={s.id}
              className="kui-particle-dot absolute rounded-full bg-[var(--text)]"
              style={
                {
                  width: s.size,
                  height: s.size,
                  '--tx': `${s.tx}px`,
                  '--ty': `${s.ty}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}
    </button>
  );
};
