import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Check, Copy, Download, RefreshCw, Upload } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode } from '../../types/kui';

type RenderStyle = 'ascii' | 'braille' | 'blocks';

const ASCII_RAMP = ' .:-=+*#%@';
const BLOCK_RAMP = ' ░▒▓█';

function toBrailleCell(
  gray: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  threshold: number
): string {
  // 2x4 Braille dot positions -> bit offsets
  const bits: [number, number, number][] = [
    [0, 0, 0x01],
    [0, 1, 0x02],
    [0, 2, 0x04],
    [1, 0, 0x08],
    [1, 1, 0x10],
    [1, 2, 0x20],
    [0, 3, 0x40],
    [1, 3, 0x80],
  ];
  let mask = 0;
  for (const [dx, dy, bit] of bits) {
    const x = cx + dx;
    const y = cy + dy;
    if (x < w && y < h && gray[y * w + x] >= threshold) {
      mask |= bit;
    }
  }
  return String.fromCharCode(0x2800 + mask);
}

export const AsciiCameraStudio: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const t = TRANSLATIONS[lang].games.ascii;
  const [style, setStyle] = useState<RenderStyle>('ascii');
  const [cols, setCols] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 44 : 72
  );
  const [invert, setInvert] = useState(false);
  const [sourceUrl, setSourceUrl] = useState('/avatar.jpg');
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState('');
  const [output, setOutput] = useState('');
  const [copied, setCopied] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const renderFromSource = useCallback(
    (source: HTMLImageElement | HTMLVideoElement, srcW: number, srcH: number) => {
      if (!srcW || !srcH) return;
      const off = document.createElement('canvas');
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      if (style === 'braille') {
        const pixW = cols * 2;
        const aspect = srcH / srcW;
        const rows = Math.max(14, Math.min(44, Math.round(cols * aspect * 0.55)));
        const pixH = rows * 4;
        off.width = pixW;
        off.height = pixH;
        ctx.drawImage(source, 0, 0, pixW, pixH);
        const data = ctx.getImageData(0, 0, pixW, pixH).data;
        const gray = new Float32Array(pixW * pixH);
        let sum = 0;
        for (let i = 0; i < gray.length; i++) {
          let lum = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
          if (invert) lum = 1 - lum;
          gray[i] = lum;
          sum += lum;
        }
        const avg = sum / gray.length;
        const lines: string[] = [];
        for (let y = 0; y < pixH; y += 4) {
          let line = '';
          for (let x = 0; x < pixW; x += 2) {
            line += toBrailleCell(gray, pixW, pixH, x, y, avg * 0.92);
          }
          lines.push(line);
        }
        setOutput(lines.join('\n'));
      } else {
        const aspect = srcH / srcW;
        const rows = Math.max(18, Math.min(46, Math.round(cols * aspect * 0.52)));
        off.width = cols;
        off.height = rows;
        ctx.drawImage(source, 0, 0, cols, rows);
        const data = ctx.getImageData(0, 0, cols, rows).data;
        const ramp = style === 'blocks' ? BLOCK_RAMP : ASCII_RAMP;
        const lines: string[] = [];
        for (let y = 0; y < rows; y++) {
          let line = '';
          for (let x = 0; x < cols; x++) {
            const idx = (y * cols + x) * 4;
            let lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
            if (invert) lum = 1 - lum;
            const ci = Math.min(ramp.length - 1, Math.max(0, Math.floor(lum * ramp.length)));
            line += ramp[ci];
          }
          lines.push(line);
        }
        setOutput(lines.join('\n'));
      }
    },
    [style, cols, invert]
  );

  // Render static image whenever source / params change
  useEffect(() => {
    if (camActive) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = sourceUrl;
    img.onload = () => {
      imgRef.current = img;
      renderFromSource(img, img.naturalWidth, img.naturalHeight);
    };
  }, [sourceUrl, camActive, renderFromSource]);

  // Live webcam frame loop when enabled
  useEffect(() => {
    if (!camActive) return;
    let rafId = 0;
    let last = 0;
    const loop = (now: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (now - last < 85) return; // ~12fps crisp retro camera cadence
      last = now;
      const vid = videoRef.current;
      if (vid && vid.videoWidth > 0) {
        renderFromSource(vid, vid.videoWidth, vid.videoHeight);
      }
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [camActive, renderFromSource]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const toggleCamera = async () => {
    if (camActive) {
      stopCamera();
      return;
    }
    setCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch {
      setCamError(t.camErr);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    stopCamera();
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
  };

  const copyText = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const exportPng = () => {
    if (!output) return;
    const lines = output.split('\n');
    const fontSize = 12;
    const lineH = 14;
    const charW = 7.4;
    const w = Math.max(420, Math.ceil(lines[0].length * charW) + 48);
    const h = lines.length * lineH + 48;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1e2026';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f5f7';
    ctx.font = `${fontSize}px monospace`;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 24, 32 + idx * lineH);
    });
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `kuilab-${style}.png`;
    a.click();
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        handleFile(e.dataTransfer.files?.[0]);
      }}
      className="kui-panel rounded-2xl p-4 sm:p-6"
    >
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {/* Controls Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ascii', label: t.ascii },
              { id: 'braille', label: t.braille },
              { id: 'blocks', label: t.blocks },
            ] as { id: RenderStyle; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setStyle(m.id)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition ${
                style === m.id
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {m.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setInvert((v) => !v)}
            className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition ${
              invert
                ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)]'
            }`}
          >
            <RefreshCw className="h-3 w-3" />
            {t.invert}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="font-mono-ui flex items-center gap-2 text-[11px] text-[var(--text-2)]">
            <span>{t.density} {cols}</span>
            <input
              type="range"
              min={40}
              max={96}
              step={4}
              value={cols}
              onChange={(e) => setCols(Number(e.target.value))}
              className="w-20 accent-[var(--text)]"
            />
          </label>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <Upload className="h-3.5 w-3.5" />
            {t.upload}
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${
              camActive
                ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
            }`}
          >
            {camActive ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            {camActive ? t.camOn : t.camOff}
          </button>

          <button
            type="button"
            onClick={copyText}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t.copied : t.copy}
          </button>

          <button
            type="button"
            onClick={exportPng}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--invert-bg)] px-2.5 py-1 text-xs font-medium text-[var(--invert-text)] hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </button>
        </div>
      </div>

      {camError && (
        <div className="font-mono-ui mb-3 text-[11px] text-[var(--text-3)]">{camError}</div>
      )}

      {/* Rendered Monochrome Character Canvas */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-3 sm:p-4">
        <pre className="font-mono-ui mx-auto w-fit whitespace-pre text-[6.5px] leading-[1.08] tracking-[0.03em] text-[var(--text)] sm:text-[9.5px] sm:tracking-[0.04em]">
          {output || 'RENDERING...'}
        </pre>
      </div>

      <div className="font-mono-ui mt-3 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[var(--text-3)] sm:text-[11px]">
        <span>{t.hint}</span>
        <span>MONOCHROME ASCII STUDIO</span>
      </div>
    </div>
  );
};
