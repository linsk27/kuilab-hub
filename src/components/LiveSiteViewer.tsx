import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Copy,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
} from 'lucide-react';
import { LIVE_SITES } from '../data/knowledge';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../types/kui';
import { sfx } from '../utils/sfx';
import { SpringTabs } from './ui/SpringTabs';
import { XiaokuiSketchLoader } from './ui/XiaokuiSketchLoader';

interface LiveSiteViewerProps {
  initialSiteId?: string;
  heightClass?: string;
  compactTabs?: boolean;
  lang?: LangCode;
}

const SITE_COPY: Record<
  LangCode,
  Record<string, { name?: string; subtitle: string }>
> = {
  zh: {
    gblog: { subtitle: '技术博客 · 工程复盘与 Skill Hub' },
    interview: { subtitle: 'AI 面试官与交互式图解题库' },
    dsmoney: { subtitle: '每秒实时滚动的轻量入账账本' },
    'signal-atlas': { subtitle: 'Three.js + CSS3D 沉浸工作站' },
  },
  en: {
    gblog: { subtitle: 'Tech Blog · Engineering Notes & Skills' },
    interview: { name: 'Interview Margin', subtitle: 'AI Interviewer & Visual Study Notes' },
    dsmoney: { name: 'DSMoney Ledger', subtitle: 'Real-time Streaming Personal Ledger' },
    'signal-atlas': { subtitle: 'Three.js + CSS3D Interactive Studio' },
  },
  ja: {
    gblog: { subtitle: '技術ブログ・設計ノート & Skill Hub' },
    interview: { name: '面接辺注', subtitle: 'AI 面接官と図解トレーニング' },
    dsmoney: { name: '大肥魚家計簿', subtitle: 'リアルタイム記帳ウェブアプリ' },
    'signal-atlas': { subtitle: 'Three.js + CSS3D 没入型スタジオ' },
  },
  fr: {
    gblog: { subtitle: 'Blog technique · Notes & Skill Hub' },
    interview: { name: 'Interview Margin', subtitle: 'Entraîneur IA & schémas techniques' },
    dsmoney: { name: 'DSMoney', subtitle: 'Carnet de comptes en temps réel' },
    'signal-atlas': { subtitle: 'Studio 3D Three.js + CSS3D' },
  },
};

const STUDIO_LABELS: Record<
  LangCode,
  {
    liveCount: string;
    desktop: string;
    mobile: string;
    copyUrl: string;
    copied: string;
    visitSite: string;
  }
> = {
  zh: {
    liveCount: '04 LIVE SITES',
    desktop: '桌面视口',
    mobile: '手机视口',
    copyUrl: '复制链接',
    copied: '已复制',
    visitSite: '访问原站',
  },
  en: {
    liveCount: '04 LIVE SITES',
    desktop: 'Desktop view',
    mobile: 'Mobile view',
    copyUrl: 'Copy URL',
    copied: 'Copied',
    visitSite: 'Open Site',
  },
  ja: {
    liveCount: '04 LIVE SITES',
    desktop: 'デスクトップ表示',
    mobile: 'モバイル表示',
    copyUrl: 'URL をコピー',
    copied: 'コピー済み',
    visitSite: '元サイトを開く',
  },
  fr: {
    liveCount: '04 SITES EN LIGNE',
    desktop: 'Vue bureau',
    mobile: 'Vue mobile',
    copyUrl: 'Copier le lien',
    copied: 'Copié',
    visitSite: 'Ouvrir le site',
  },
};

export const LiveSiteViewer: React.FC<LiveSiteViewerProps> = ({
  initialSiteId = 'gblog',
  heightClass = 'h-[calc(100vh-148px)]',
  compactTabs = false,
  lang = 'zh',
}) => {
  const t = TRANSLATIONS[lang].sites;
  const ui = STUDIO_LABELS[lang];
  const siteMeta = SITE_COPY[lang];

  const [activeId, setActiveId] = useState(
    LIVE_SITES.some((s) => s.id === initialSiteId) ? initialSiteId : LIVE_SITES[0].id
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);

  const activeSite = LIVE_SITES.find((s) => s.id === activeId) || LIVE_SITES[0];
  const activeCopy = siteMeta[activeSite.id];
  const activeName = activeCopy?.name || activeSite.name;
  const frameSrc = activeSite.embedUrl || activeSite.url;

  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setLoading(false), 4500);
    return () => window.clearTimeout(timer);
  }, [loading, activeId, reloadKey]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const switchSite = (id: string) => {
    if (id === activeId) return;
    sfx.tick(700, 0.025);
    setLoading(true);
    setActiveId(id);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeSite.url);
      sfx.tick(780, 0.022);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  // Compact inline version used inside ChatWorkspace cards
  if (compactTabs && !fullscreen) {
    return (
      <div className={`kui-panel flex flex-col overflow-hidden rounded-2xl ${heightClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-solid)] px-3 py-2">
          <SpringTabs
            layoutId="chat-site-tabs"
            items={LIVE_SITES.map((s) => ({
              id: s.id,
              label: siteMeta[s.id]?.name || s.name,
            }))}
            activeId={activeSite.id}
            onChange={switchSite}
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setReloadKey((k) => k + 1);
              }}
              title={t.refresh}
              className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title={t.fullscreen}
              className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <a
              href={activeSite.url}
              target="_blank"
              rel="noreferrer"
              title={t.openNewTab}
              className="inline-flex items-center rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        <div className="relative flex-1 bg-[var(--bg)]">
          {loading && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg)]/80 backdrop-blur-sm">
              <span className="font-mono-ui ai-shimmer text-xs tracking-widest">
                LOADING {activeSite.host.toUpperCase()} ...
              </span>
            </div>
          )}
          <iframe
            key={`${activeSite.id}-${reloadKey}`}
            src={frameSrc}
            title={activeName}
            onLoad={() => setLoading(false)}
            className="h-full w-full border-0"
            allow="clipboard-write; fullscreen"
          />
        </div>
      </div>
    );
  }

  // Sculpted Browser Frame (shared between full Sites Studio and Fullscreen portal)
  const browserStage = (
    <div
      className={
        fullscreen
          ? 'fixed inset-3 z-[100] flex flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] shadow-2xl sm:inset-5'
          : 'kui-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl'
      }
    >
      {/* Monochrome Studio Browser Chrome */}
      <div className="relative flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-solid)] px-3 py-2 sm:px-3.5">
        {/* Left: Minimalist Window Dots (desktop) */}
        <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)] opacity-75" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)] opacity-50" />
        </div>

        {/* Center: Tactile Address Bar with Click-to-Copy */}
        <button
          type="button"
          onClick={handleCopyUrl}
          title={copied ? ui.copied : ui.copyUrl}
          className="font-mono-ui group flex min-w-0 max-w-md flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)]/75 px-3 py-1 text-[11px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        >
          <Lock className="h-2.5 w-2.5 shrink-0 text-[var(--text-3)]" />
          <span className="truncate">{activeSite.host}</span>
          {copied ? (
            <Check className="h-3 w-3 shrink-0 text-[var(--text)]" />
          ) : (
            <Copy className="h-2.5 w-2.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-65" />
          )}
        </button>

        {/* Right: Viewport Switcher (desktop) + Reload + Fullscreen + External */}
        <div className="flex shrink-0 items-center gap-1">
          <div className="mr-1 hidden items-center rounded-lg border border-[var(--border)] bg-[var(--bg)]/60 p-0.5 lg:flex">
            <button
              type="button"
              onClick={() => {
                sfx.tick(640, 0.02);
                setViewportMode('desktop');
              }}
              title={ui.desktop}
              aria-label={ui.desktop}
              className={`cursor-pointer rounded-md p-1 transition ${
                viewportMode === 'desktop'
                  ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'text-[var(--text-3)] hover:text-[var(--text)]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.tick(720, 0.02);
                setViewportMode('mobile');
              }}
              title={ui.mobile}
              aria-label={ui.mobile}
              className={`cursor-pointer rounded-md p-1 transition ${
                viewportMode === 'mobile'
                  ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'text-[var(--text-3)] hover:text-[var(--text)]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.tick(660, 0.022);
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
            title={t.refresh}
            aria-label={t.refresh}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.tick(700, 0.022);
              setFullscreen((f) => !f);
            }}
            title={fullscreen ? t.exitFullscreen : t.fullscreen}
            aria-label={fullscreen ? t.exitFullscreen : t.fullscreen}
            className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] sm:flex"
          >
            {fullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <a
            href={activeSite.url}
            target="_blank"
            rel="noreferrer"
            title={t.openNewTab}
            aria-label={t.openNewTab}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Hairline Loading Progress Beam */}
        {loading && (
          <div className="kui-rag-beam pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-[var(--border)]" />
        )}
      </div>

      {/* Live Viewport Area */}
      <div
        className={`relative flex-1 overflow-hidden ${
          viewportMode === 'mobile' && !fullscreen
            ? 'bg-dot-matrix flex items-center justify-center bg-[var(--bg)] p-4'
            : 'bg-[var(--bg)]'
        }`}
      >
        {loading && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg)]/88 backdrop-blur-sm">
            <XiaokuiSketchLoader
              variant="full"
              lang={lang}
              label={`CONNECTING · ${activeSite.host.toUpperCase()}`}
              className="bg-transparent"
            />
          </div>
        )}

        <div
          className={
            viewportMode === 'mobile' && !fullscreen
              ? 'flex h-full max-h-[760px] w-[390px] max-w-full flex-col overflow-hidden rounded-[28px] border-[5px] border-[var(--border-strong)] bg-[var(--bg)] shadow-2xl'
              : 'h-full w-full'
          }
        >
          {viewportMode === 'mobile' && !fullscreen && (
            <div className="flex shrink-0 items-center justify-center bg-[var(--surface-solid)] py-1.5">
              <span className="h-1 w-14 rounded-full bg-[var(--border-strong)]" />
            </div>
          )}
          <iframe
            key={`${activeSite.id}-${reloadKey}`}
            src={frameSrc}
            title={activeName}
            onLoad={() => setLoading(false)}
            className="h-full w-full flex-1 border-0"
            allow="clipboard-write; fullscreen"
          />
        </div>
      </div>
    </div>
  );

  if (fullscreen && typeof document !== 'undefined') {
    return createPortal(
      <div
        onClick={() => setFullscreen(false)}
        className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-sm"
      >
        <div onClick={(e) => e.stopPropagation()}>{browserStage}</div>
      </div>,
      document.body
    );
  }

  return (
    <div className={`flex flex-col gap-3 lg:flex-row lg:gap-4 ${heightClass}`}>
      {/* Mobile & Tablet (<lg): Crisp Horizontal Snap-Scroll Site Switcher Cards */}
      <div className="no-scrollbar -mx-1 flex shrink-0 gap-2 overflow-x-auto px-1 pb-0.5 lg:hidden">
        {LIVE_SITES.map((site, idx) => {
          const active = site.id === activeSite.id;
          const meta = siteMeta[site.id];
          const displayName = meta?.name || site.name;
          return (
            <button
              key={site.id}
              type="button"
              onClick={() => switchSite(site.id)}
              className={`group flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all ${
                active
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)] shadow-sm'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              <span
                className={`font-mono-ui text-[10px] ${
                  active ? 'opacity-70' : 'text-[var(--text-3)]'
                }`}
              >
                0{idx + 1}
              </span>
              <div className="min-w-0">
                <div className="whitespace-nowrap text-xs font-semibold leading-tight">
                  {displayName}
                </div>
                <div
                  className={`font-mono-ui mt-0.5 whitespace-nowrap text-[10px] ${
                    active ? 'opacity-70' : 'text-[var(--text-3)]'
                  }`}
                >
                  {site.tag}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop (lg+): Architectural Left Editorial Site Directory Rail */}
      <aside className="hidden w-[252px] shrink-0 flex-col justify-between gap-3 lg:flex">
        <div className="space-y-2">
          {/* Minimal Telemetry Header */}
          <div className="font-mono-ui flex items-center justify-between px-1.5 pb-1 text-[10.5px] tracking-[0.16em] text-[var(--text-3)]">
            <span className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--text)] opacity-35" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--text)]" />
              </span>
              {ui.liveCount}
            </span>
            <span>KUILAB</span>
          </div>

          {/* 4 Numbered Sculptural Index Cards */}
          <div className="space-y-2">
            {LIVE_SITES.map((site, idx) => {
              const active = site.id === activeSite.id;
              const meta = siteMeta[site.id];
              const displayName = meta?.name || site.name;
              const displaySub = meta?.subtitle || site.subtitle;
              return (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => switchSite(site.id)}
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty('--sx', `${e.clientX - rect.left}px`);
                    e.currentTarget.style.setProperty('--sy', `${e.clientY - rect.top}px`);
                  }}
                  className={`kui-spotlight-card group relative flex w-full cursor-pointer flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition-all ${
                    active
                      ? 'border-[var(--border-strong)] bg-[var(--surface-solid)] shadow-sm'
                      : 'border-[var(--border)] bg-[var(--surface)]/75 hover:border-[var(--border-strong)] hover:bg-[var(--surface)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sites-rail-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute bottom-3 left-0 top-3 w-[3px] rounded-r-full bg-[var(--text)]"
                    />
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ui text-[10px] font-medium tracking-wider text-[var(--text-3)]">
                      0{idx + 1} · {site.tag.toUpperCase()}
                    </span>
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-opacity ${
                        active ? 'bg-[var(--text)] opacity-100' : 'bg-[var(--text-3)] opacity-25'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-semibold tracking-tight ${
                        active ? 'text-[var(--text)]' : 'text-[var(--text-2)] group-hover:text-[var(--text)]'
                      }`}
                    >
                      {displayName}
                    </span>
                    <ArrowUpRight
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        active
                          ? 'text-[var(--text)] opacity-80'
                          : 'text-[var(--text-3)] opacity-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-75'
                      }`}
                    />
                  </div>

                  <p className="line-clamp-2 text-[11.5px] leading-relaxed text-[var(--text-3)]">
                    {displaySub}
                  </p>

                  <span className="font-mono-ui pt-0.5 text-[10px] text-[var(--text-3)] opacity-80">
                    {site.host}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct Launch Strip for Active Site */}
        <a
          href={activeSite.url}
          target="_blank"
          rel="noreferrer"
          className="font-mono-ui flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[11px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-solid)] hover:text-[var(--text)]"
        >
          <span className="truncate">{ui.visitSite} · {activeName}</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
        </a>
      </aside>

      {/* Right Stage: Monochrome Browser Frame */}
      {browserStage}
    </div>
  );
};
