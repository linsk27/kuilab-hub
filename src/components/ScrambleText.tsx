import React, { useEffect, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_+#*<>[]';

interface ScrambleTextProps {
  text: string;
  className?: string;
  delay?: number;
  speed?: number;
}

export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  className = '',
  delay = 80,
  speed = 24,
}) => {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(text);
      return;
    }

    let frame = 0;
    let intervalId: number | undefined;
    const timeoutId = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        frame += 1;
        const resolvedCount = Math.floor(frame / 1.5);
        const next = text
          .split('')
          .map((ch, idx) => {
            if (ch === ' ' || ch === '·' || ch === '—') return ch;
            if (idx < resolvedCount) return ch;
            return GLYPHS[(idx * 7 + frame * 3) % GLYPHS.length];
          })
          .join('');
        setDisplay(next);
        if (resolvedCount >= text.length) {
          setDisplay(text);
          if (intervalId) window.clearInterval(intervalId);
        }
      }, speed);
    }, delay);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [text, delay, speed]);

  return <span className={className}>{display}</span>;
};
