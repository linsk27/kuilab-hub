import React from 'react';
import { motion } from 'framer-motion';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

const RollingDigit: React.FC<{ digit: number }> = ({ digit }) => (
  <span className="relative inline-block h-[1.15em] w-[0.64em] overflow-hidden align-bottom leading-[1.15em]">
    <motion.span
      animate={{ y: `${-digit * 10}%` }}
      transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.6 }}
      className="flex flex-col items-center"
    >
      {DIGITS.map((d) => (
        <span key={d} className="block h-[1.15em] leading-[1.15em]">
          {d}
        </span>
      ))}
    </motion.span>
  </span>
);

interface SlidingNumberProps {
  value: string | number;
  className?: string;
}

/**
 * Mechanical vertical-drum rolling digits (Animate UI style).
 * Non-digit characters (e.g. ':' or ',') render cleanly inline without shifting.
 */
export const SlidingNumber: React.FC<SlidingNumberProps> = ({ value, className = '' }) => {
  const str = String(value);
  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`}>
      {Array.from(str).map((ch, idx) => {
        const num = ch >= '0' && ch <= '9' ? Number(ch) : -1;
        if (num >= 0) {
          return <RollingDigit key={`d-${idx}`} digit={num} />;
        }
        return (
          <span key={`c-${idx}`} className="inline-block">
            {ch}
          </span>
        );
      })}
    </span>
  );
};
