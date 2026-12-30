import React from 'react';
import type { LangCode } from '../../types/kui';

interface XiaokuiSketchLoaderProps {
  variant?: 'full' | 'compact' | 'mini';
  lang?: LangCode;
  label?: string;
  className?: string;
}

const DEFAULT_LABELS: Record<LangCode, string> = {
  zh: '小葵正在努力画图中…',
  en: 'Kui-chan is sketching…',
  ja: '小葵がお絵かき中…',
  fr: 'Kui-chan dessine…',
};

/**
 * Original 2D Chibi Anime Mascot "小葵 (Kui-chan)" Live Sketching Loader.
 * Pure inline SVG + GPU CSS keyframes (0ms load, zero network dependency, adapts to light & graphite dark themes).
 */
export const XiaokuiSketchLoader: React.FC<XiaokuiSketchLoaderProps> = ({
  variant = 'compact',
  lang = 'zh',
  label,
  className = '',
}) => {
  const caption = label || DEFAULT_LABELS[lang] || DEFAULT_LABELS.zh;

  if (variant === 'mini') {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-[var(--surface-solid)] ${className}`}
        aria-label={caption}
      >
        <svg
          viewBox="0 0 120 96"
          className="h-12 w-14 overflow-visible text-[var(--text)]"
          fill="none"
          aria-hidden="true"
        >
          {/* Mini Easel */}
          <g className="kui-bob">
            <rect
              x="66"
              y="26"
              width="36"
              height="44"
              rx="6"
              fill="var(--bg)"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeOpacity="0.72"
            />
            <path
              d="M74 52 C79 40, 84 44, 88 38 C91 45, 94 49, 96 52"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="kui-draw-stroke"
            />
            {/* Mini Chibi Head */}
            <circle
              cx="36"
              cy="44"
              r="18"
              fill="var(--bg)"
              stroke="currentColor"
              strokeWidth="2.4"
            />
            {/* Ahoge */}
            <path
              d="M36 26 C33 17, 43 16, 42 23"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              className="kui-ahoge"
            />
            {/* Eyes */}
            <g className="kui-blink">
              <circle cx="31" cy="45" r="2.2" fill="currentColor" />
              <circle cx="42" cy="45" r="2.2" fill="currentColor" />
            </g>
            {/* Sketching Hand + Pen */}
            <g className="kui-sketch-arm">
              <path
                d="M50 54 L76 44"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <circle cx="77" cy="43.5" r="2" fill="currentColor" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  const svgSize = variant === 'full' ? 'w-44 h-36 sm:w-52 sm:h-40' : 'w-36 h-28 sm:w-40 sm:h-32';

  return (
    <div
      className={`bg-dot-matrix relative flex h-full w-full flex-col items-center justify-center gap-2 overflow-hidden bg-[var(--surface-solid)] px-3 py-4 select-none ${className}`}
      role="status"
      aria-label={caption}
    >
      {/* Soft Monochrome Ambient Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-32 w-32 rounded-full opacity-20 blur-2xl"
        style={{ background: 'var(--text)' }}
      />

      <svg
        viewBox="0 0 220 164"
        className={`relative z-10 overflow-visible text-[var(--text)] ${svgSize}`}
        fill="none"
        aria-hidden="true"
      >
        {/* Ground Soft Shadow */}
        <ellipse
          cx="112"
          cy="148"
          rx="74"
          ry="7"
          fill="currentColor"
          fillOpacity="0.11"
        />

        {/* === RIGHT SIDE: Wooden / Studio Drawing Easel === */}
        <g>
          {/* Easel Legs */}
          <path
            d="M142 114 L132 146 M174 114 L184 146 M158 114 L158 144"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeOpacity="0.58"
          />
          {/* Easel Top Peg */}
          <path
            d="M158 28 L158 38"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
          {/* Tilted Canvas Board */}
          <g transform="rotate(4 158 76)">
            <rect
              x="120"
              y="36"
              width="76"
              height="80"
              rx="10"
              fill="var(--bg)"
              stroke="currentColor"
              strokeWidth="2.6"
            />
            {/* Inner Drawing Frame */}
            <rect
              x="128"
              y="44"
              width="60"
              height="62"
              rx="5"
              fill="var(--surface-solid)"
              fillOpacity="0.55"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeOpacity="0.24"
            />
            {/* Live Self-Drawing Ink Art (Mountains + Sun + Starry Wave) */}
            <path
              d="M134 92 L147 72 L157 84 L167 66 L182 92"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="kui-draw-stroke"
            />
            <circle
              cx="144"
              cy="58"
              r="5.5"
              stroke="currentColor"
              strokeWidth="2"
              className="kui-draw-stroke-delay"
            />
            <path
              d="M135 98 Q158 94 181 98"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeOpacity="0.48"
              className="kui-draw-stroke-delay"
            />
          </g>
          {/* Easel Bottom Ledge */}
          <rect
            x="116"
            y="112"
            width="84"
            height="6"
            rx="3"
            fill="var(--bg)"
            stroke="currentColor"
            strokeWidth="2.2"
          />
        </g>

        {/* === LEFT SIDE: 2D Chibi Anime Xiaokui (小葵) === */}
        <g className="kui-bob">
          {/* Back Twin-Tails (Left & Right bouncy anime side-tails) */}
          <path
            d="M44 76 C26 78, 22 104, 34 114 C42 110, 44 96, 48 86 Z"
            fill="var(--surface-hover)"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M96 74 C112 76, 114 98, 104 108 C97 104, 96 92, 92 84 Z"
            fill="var(--surface-hover)"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Cute Micro-Chuuni Capelet & Hoodie Body */}
          <path
            d="M52 104 C46 118, 44 134, 48 144 L94 144 C98 134, 96 118, 88 104 Z"
            fill="var(--bg)"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Little Collar Ribbon */}
          <path
            d="M62 106 L71 114 L80 106"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M71 114 L66 123 M71 114 L76 123"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Left Resting Hand Holding Mini Palette */}
          <ellipse
            cx="46"
            cy="124"
            rx="11"
            ry="7.5"
            transform="rotate(-16 46 124)"
            fill="var(--bg)"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <circle cx="42" cy="123" r="1.7" fill="currentColor" fillOpacity="0.85" />
          <circle cx="47" cy="121" r="1.7" fill="currentColor" fillOpacity="0.55" />
          <circle cx="51" cy="125" r="1.7" fill="currentColor" fillOpacity="0.35" />

          {/* Chibi Head Base */}
          <ellipse
            cx="70"
            cy="72"
            rx="30"
            ry="27.5"
            fill="var(--bg)"
            stroke="currentColor"
            strokeWidth="2.6"
          />

          {/* Soft Anime Hair Cap & Swept Bangs */}
          <path
            d="M40 70 C40 46, 56 38, 71 38 C87 38, 100 47, 100 70 C95 62, 90 56, 84 62 C80 54, 75 51, 70 61 C65 51, 59 54, 55 62 C50 56, 45 62, 40 70 Z"
            fill="var(--surface-hover)"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Signature Bouncy Ahoge (呆毛) */}
          <path
            d="M70 39 C64 23, 81 20, 82 32 C82 36, 76 38, 73 39"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            className="kui-ahoge"
          />

          {/* Signature Little 4-Point Sunflower / Star Hairpin (小葵徽章) */}
          <g transform="translate(89 51)">
            <path
              d="M0 -6 L1.8 -1.8 L6 0 L1.8 1.8 L0 6 L-1.8 1.8 L-6 0 L-1.8 -1.8 Z"
              fill="currentColor"
            />
          </g>

          {/* Expressive Sparkling Anime Eyes (with Blink!) */}
          <g className="kui-blink">
            {/* Left Eye */}
            <ellipse cx="59" cy="76" rx="4.4" ry="5.5" fill="currentColor" />
            <circle cx="57.6" cy="74.2" r="1.7" fill="var(--bg)" />
            <circle cx="60.4" cy="78.2" r="0.9" fill="var(--bg)" />
            {/* Right Eye (glancing joyfully toward canvas!) */}
            <ellipse cx="83" cy="76" rx="4.4" ry="5.5" fill="currentColor" />
            <circle cx="81.6" cy="74.2" r="1.7" fill="var(--bg)" />
            <circle cx="84.4" cy="78.2" r="0.9" fill="var(--bg)" />
          </g>

          {/* Rosy Kawaii Cheek Blush */}
          <ellipse cx="51" cy="83.5" rx="4.5" ry="2.2" fill="#f48fb1" fillOpacity="0.45" />
          <ellipse cx="90" cy="83.5" rx="4.5" ry="2.2" fill="#f48fb1" fillOpacity="0.45" />

          {/* Happy Cat-Like Smile ("ω" expression) */}
          <path
            d="M66.5 85 C68.2 87.5, 70.3 87.5, 71.5 85.4 C72.7 87.5, 74.8 87.5, 76.5 85"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Right Sketching Arm + Magic Stylus Brush */}
          <g className="kui-sketch-arm">
            {/* Arm Sleeve */}
            <path
              d="M87 112 C99 109, 108 101, 114 93"
              stroke="currentColor"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M87 112 C99 109, 108 101, 114 93"
              stroke="var(--bg)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Hand */}
            <circle
              cx="116"
              cy="91"
              r="4.2"
              fill="var(--bg)"
              stroke="currentColor"
              strokeWidth="2.1"
            />
            {/* Paintbrush / Stylus */}
            <path
              d="M111 95 L138 76"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M137 77 L144 72"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* === FLOATING MAGIC SPARKLES AROUND BRUSH TIP === */}
        <g className="kui-sparkle-1">
          <path
            d="M148 56 L149.8 60.2 L154 62 L149.8 63.8 L148 68 L146.2 63.8 L142 62 L146.2 60.2 Z"
            fill="currentColor"
            fillOpacity="0.85"
          />
        </g>
        <g className="kui-sparkle-2">
          <path
            d="M118 44 L119.2 46.8 L122 48 L119.2 49.2 L118 52 L116.8 49.2 L114 48 L116.8 46.8 Z"
            fill="currentColor"
            fillOpacity="0.65"
          />
        </g>
        <g className="kui-sparkle-3">
          <circle cx="196" cy="48" r="2.2" fill="currentColor" fillOpacity="0.55" />
        </g>
      </svg>

      {/* Cozy Caption */}
      <div className="relative z-10 flex items-center gap-1.5">
        <span className="font-mono-ui ai-shimmer text-[11px] tracking-[0.12em]">
          {caption}
        </span>
      </div>
    </div>
  );
};
