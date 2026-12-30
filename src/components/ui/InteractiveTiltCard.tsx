import React, { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';

interface InteractiveTiltCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  tiltMax?: number;
  index?: number;
  layoutId?: string;
  'data-cursor'?: string;
}

/**
 * Inspired by Motion Primitives `Tilt` + React Bits `GlareHover` & `BlurReveal`.
 * Drives subtle 3D perspective tilt + monochrome specular glare purely via MotionValues (60fps, 0 re-renders).
 */
export const InteractiveTiltCard: React.FC<InteractiveTiltCardProps> = ({
  children,
  className = '',
  onClick,
  tiltMax = 3.2,
  index = 0,
  layoutId,
  'data-cursor': dataCursor,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRx, { stiffness: 320, damping: 28, mass: 0.35 });
  const rotateY = useSpring(rawRy, { stiffness: 320, damping: 28, mass: 0.35 });
  const smoothOpacity = useSpring(glareOpacity, { stiffness: 260, damping: 30 });

  const glareBg = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, var(--glare-color), transparent 72%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRx.set((0.5 - py) * tiltMax * 2);
    rawRy.set((px - 0.5) * tiltMax * 2);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
    e.currentTarget.style.setProperty('--sx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--sy', `${e.clientY - rect.top}px`);
  };

  const handlePointerLeave = () => {
    rawRx.set(0);
    rawRy.set(0);
    glareOpacity.set(0);
  };

  return (
    <motion.div
      ref={ref}
      layoutId={layoutId}
      data-cursor={dataCursor}
      initial={{ opacity: 0, y: 14, filter: 'blur(3px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      whileTap={{ scale: 0.988 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.34,
        delay: Math.min(index * 0.04, 0.24),
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1000,
        transformStyle: 'preserve-3d',
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      className={`relative will-change-transform ${className}`}
    >
      {/* Cursor-Tracking Monochrome Specular Glare Overlay */}
      <motion.div
        aria-hidden="true"
        style={{ background: glareBg, opacity: smoothOpacity }}
        className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
      />
      {children}
    </motion.div>
  );
};
