import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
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
import { SitesCurvedStage } from './SitesCurvedStage';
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
    desktop: string;
    mobile: string;
    copyUrl: string;
    copied: string;
    backToStage: string;
  }
> = {
  zh: {
    desktop: '桌面视口',
    mobile: '手机视口',
    copyUrl: '复制链接',
    copied: '已复制',
    backToStage: '3D 环幕',
  },
  en: {
    desktop: 'Desktop view',
    mobile: 'Mobile view',
    copyUrl: 'Copy URL',
    copied: 'Copied',
    backToStage: '3D Stage',
  },
  ja: {
    desktop: 'デスクトップ表示',
    mobile: 'モバイル表示',
    copyUrl: 'URL をコピー',
    copied: 'コピー済み',
    backToStage: '3D 環幕',
  },
  fr: {
    desktop: 'Vue bureau',
    mobile: 'Vue mobile',
    copyUrl: 'Copier le lien',
    copied: 'Copié',
    backToStage: 'Scène 3D',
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
  const [viewMode, setViewMode] = useState<'stage' | 'browser'>(compactTabs ? 'browser' : 'stage');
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
    if (viewMode === 'browser') setLoading(true);
    setActiveId(id);
  };

  const enterLiveBrowser = (id: string) => {
    setActiveId(id);
    setLoading(true);
    setViewMode('browser');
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

  // Clean Full-Width Monochrome Browser Frame (no bulky sidebar)
  const browserStage = (
    <div
      className={
        fullscreen
          ? 'fixed inset-3 z-[100] flex flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] shadow-2xl sm:inset-5'
          : 'kui-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl'
      }
    >
      {/* Unified Slim Browser Chrome: Back to 3D + Site Switcher + Address + Viewport Controls */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-solid)] px-3 py-2 sm:flex-nowrap sm:px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          {!fullscreen && (
            <button
              type="button"
              onClick={() => {
                sfx.tick(640, 0.022);
                setViewMode('stage');
              }}
              className="font-mono-ui inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)]/80 px-2.5 py-1 text-[10.5px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>{ui.backToStage}</span>
            </button>
          )}

          {/* Compact inline site switcher tabs */}
          <div className="no-scrollbar hidden items-center gap-1 overflow-x-auto md:flex">
            {LIVE_SITES.map((s) => {
              const active = s.id === activeSite.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => switchSite(s.id)}
                  className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  {siteMeta[s.id]?.name || s.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Click-to-Copy Address Bar */}
        <button
          type="button"
          onClick={handleCopyUrl}
          title={copied ? ui.copied : ui.copyUrl}
          className="font-mono-ui group flex min-w-0 max-w-xs flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)]/75 px-3 py-1 text-[11px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        >
          <Lock className="h-2.5 w-2.5 shrink-0 text-[var(--text-3)]" />
          <span className="truncate">{activeSite.host}</span>
          {copied ? (
            <Check className="h-3 w-3 shrink-0 text-[var(--text)]" />
          ) : (
            <Copy className="h-2.5 w-2.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-65" />
          )}
        </button>

        {/* Right: Viewport Switcher + Reload + Fullscreen + External */}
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
    <div className={`flex flex-col ${heightClass}`}>
      <AnimatePresence mode="wait">
        {viewMode === 'stage' ? (
          <motion.div
            key="sites-3d-stage"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <SitesCurvedStage
              activeId={activeSite.id}
              lang={lang}
              siteMeta={siteMeta}
              onSelect={switchSite}
              onEnterLive={enterLiveBrowser}
            />
          </motion.div>
        ) : (
          <motion.div
            key="sites-browser-stage"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {browserStage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
