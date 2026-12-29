import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Maximize2, Minimize2, RotateCw } from 'lucide-react';
import { LIVE_SITES } from '../data/knowledge';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../types/kui';
import { SpringTabs } from './ui/SpringTabs';

interface LiveSiteViewerProps {
  initialSiteId?: string;
  heightClass?: string;
  compactTabs?: boolean;
  lang?: LangCode;
}

export const LiveSiteViewer: React.FC<LiveSiteViewerProps> = ({
  initialSiteId = 'gblog',
  heightClass = 'h-[calc(100vh-148px)]',
  compactTabs = false,
  lang = 'zh',
}) => {
  const t = TRANSLATIONS[lang].sites;
  const [activeId, setActiveId] = useState(
    LIVE_SITES.some((s) => s.id === initialSiteId) ? initialSiteId : LIVE_SITES[0].id
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const activeSite = LIVE_SITES.find((s) => s.id === activeId) || LIVE_SITES[0];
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
    setLoading(true);
    setActiveId(id);
  };

  const content = (
    <div
      className={
        fullscreen
          ? 'fixed inset-4 z-[100] flex flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] shadow-2xl'
          : `kui-panel flex flex-col overflow-hidden rounded-2xl ${heightClass}`
      }
    >
      {/* Clean Monochrome Site Switcher Bar with Mercury Spring Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-solid)] px-3 py-2">
        <SpringTabs
          layoutId={compactTabs ? 'chat-site-tabs' : 'live-site-tabs'}
          items={LIVE_SITES.map((s) => ({
            id: s.id,
            label: compactTabs ? s.name : `${s.name} · ${s.tag}`,
          }))}
          activeId={activeSite.id}
          onChange={switchSite}
        />

        <div className="flex items-center gap-1.5">
          <span className="font-mono-ui hidden rounded-md border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--text-3)] md:inline">
            {activeSite.host}
          </span>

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
            onClick={() => setFullscreen((f) => !f)}
            title={fullscreen ? t.exitFullscreen : t.fullscreen}
            className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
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
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Live Embedded Iframe Viewport */}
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
          title={activeSite.name}
          onLoad={() => setLoading(false)}
          className="h-full w-full border-0"
          allow="clipboard-write; fullscreen"
        />
      </div>
    </div>
  );

  if (fullscreen && typeof document !== 'undefined') {
    return createPortal(
      <div className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm">{content}</div>,
      document.body
    );
  }

  return content;
};
