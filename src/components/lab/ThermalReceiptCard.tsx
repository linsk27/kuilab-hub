import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy, Download } from 'lucide-react';
import { PROFILE } from '../../data/knowledge';
import { TRANSLATIONS } from '../../i18n/translations';
import type { LangCode } from '../../types/kui';
import { emitIslandPulse } from '../ui/DynamicIsland';
import { ParticleButton } from '../ui/ParticleButton';

const BAR_PATTERN = [
  2, 1, 3, 1, 1, 2, 4, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 4, 1, 2, 1, 2, 3, 1, 1, 2,
  2, 1, 3, 1, 2, 1, 1, 3, 2, 2, 1, 2, 1, 3, 1, 2,
];

function formatReceiptTime() {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export const ThermalReceiptCard: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const t = TRANSLATIONS[lang];
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);

  const serial = useMemo(
    () => `KUI-${String(Math.floor(1000 + Math.random() * 9000))}`,
    []
  );
  const stamp = useMemo(() => formatReceiptTime(), []);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 10, ry: nx * 12 });
  };

  const copyWeChat = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.wechat);
      setCopied(true);
      emitIslandPulse(`${t.pass.copiedToast} ${PROFILE.wechat}`, 'COPY');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const exportPng = () => {
    const w = 640;
    const h = 840;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = '#18181b';
    ctx.font = '700 34px monospace';
    ctx.fillText('KUI LAB · PASS', 56, 92);

    ctx.font = '500 18px monospace';
    ctx.fillStyle = '#52525b';
    ctx.fillText(`NO. ${serial}   ${stamp} UTC+8`, 56, 128);

    ctx.strokeStyle = '#d4d4d8';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(56, 158);
    ctx.lineTo(w - 56, 158);
    ctx.stroke();
    ctx.setLineDash([]);

    const rows: [string, string][] = [
      ['OWNER', `${PROFILE.handle} (${PROFILE.alias})`],
      ['ROLE', PROFILE.role],
      ['STACK', 'LLM · Agent · RAG · React · TS'],
      [
        'SITES',
        lang === 'zh'
          ? 'GBlog / 面试边注 / 大肥鱼账本'
          : lang === 'ja'
            ? 'GBlog / 面接辺注 / 大肥魚家計簿'
            : 'GBlog / Interview Margin / Dafeiyu',
      ],
      ['WECHAT', PROFILE.wechat],
      ['GITHUB', 'github.com/linsk27'],
      ['BLOG', 'gblog.kuilab.cn'],
    ];

    let y = 212;
    for (const [k, v] of rows) {
      ctx.fillStyle = '#71717a';
      ctx.font = '600 16px monospace';
      ctx.fillText(k, 56, y);
      ctx.fillStyle = '#18181b';
      ctx.font = '600 19px sans-serif';
      ctx.fillText(v, 180, y);
      y += 56;
    }

    ctx.strokeStyle = '#d4d4d8';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(56, 628);
    ctx.lineTo(w - 56, 628);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw barcode
    let bx = 68;
    ctx.fillStyle = '#18181b';
    for (let i = 0; i < BAR_PATTERN.length; i++) {
      const bw = BAR_PATTERN[i] * 5;
      if (i % 2 === 0) ctx.fillRect(bx, 660, bw, 84);
      bx += bw + 3;
      if (bx > w - 70) break;
    }

    ctx.fillStyle = '#52525b';
    ctx.font = '500 15px monospace';
    ctx.fillText(`* ${serial} * KUILAB.CN *`, 196, 778);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `kuilab-pass-${serial.toLowerCase()}.png`;
    a.click();
    setExported(true);
    emitIslandPulse(`${t.pass.exportedToast} ${serial}.png`, 'PNG');
    window.setTimeout(() => setExported(false), 1800);
  };

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{ perspective: '1000px' }}
      className="h-full w-full"
    >
      <div
        className="kui-panel relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-strong)] p-6 transition-transform duration-150 ease-out"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Top Receipt Header */}
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-[var(--border-strong)] pb-4">
          <div>
            <div className="font-mono-ui text-[10.5px] tracking-[0.22em] text-[var(--text-3)]">
              THERMAL PASS · {serial}
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--text)]">
              {PROFILE.handle}
            </h1>
            <div className="font-mono-ui mt-1 text-[11px] text-[var(--text-2)]">
              {PROFILE.alias} · {PROFILE.role}
            </div>
          </div>
          <span className="font-mono-ui rounded-md border border-[var(--border-strong)] px-2 py-1 text-[10px] text-[var(--text)]">
            {t.pass.valid}
          </span>
        </div>

        {/* Receipt Itemized Lines */}
        <div className="font-mono-ui space-y-2.5 border-b border-dashed border-[var(--border-strong)] py-4 text-xs">
          {[
            { k: 'ISSUED', v: `${stamp} UTC+8` },
            { k: 'FOCUS', v: 'AI Agent · Generative UI' },
            { k: 'SITES', v: '04 LIVE DEPLOYMENTS' },
            { k: 'WECHAT', v: PROFILE.wechat },
          ].map((row) => (
            <div key={row.k} className="flex items-center justify-between gap-3">
              <span className="text-[var(--text-3)]">{row.k}</span>
              <span className="text-right font-medium text-[var(--text)]">{row.v}</span>
            </div>
          ))}
        </div>

        {/* Monochrome Barcode */}
        <div className="py-4">
          <div className="flex h-12 w-full items-stretch justify-between gap-[2px] overflow-hidden opacity-90">
            {BAR_PATTERN.map((w, i) => (
              <span
                key={i}
                style={{ flexGrow: w }}
                className={i % 2 === 0 ? 'bg-[var(--text)]' : 'bg-transparent'}
              />
            ))}
          </div>
          <div className="font-mono-ui mt-2 flex items-center justify-between text-[10px] tracking-[0.2em] text-[var(--text-3)]">
            <span>*{serial}*</span>
            <span>KUILAB.CN</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <ParticleButton
            type="button"
            onClick={copyWeChat}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--invert-bg)] px-3.5 py-2 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t.pass.wechatCopied : `${t.pass.wechatBtn} ${PROFILE.wechat}`}
          </ParticleButton>

          <ParticleButton
            type="button"
            onClick={exportPng}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
          >
            <Download className="h-3.5 w-3.5" />
            {exported ? t.pass.exported : t.pass.exportPng}
          </ParticleButton>

          <a
            href={PROFILE.github}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            GitHub
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>

          <a
            href={PROFILE.bilibili}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            {t.pass.bilibili}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
