import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Camera,
  FileText,
  Gamepad2,
  Globe,
  Layers,
  LayoutGrid,
  Sparkles,
  X,
} from 'lucide-react';
import { PROFILE, PROJECTS, RESUME } from '../data/knowledge';
import { TRANSLATIONS } from '../i18n/translations';
import type { ArticleItem, LangCode, PageRoute, ProjectItem, ThemeMode } from '../types/kui';
import { ErrorBoundary } from './ErrorBoundary';
import { MagneticScrollRuler } from './ui/MagneticScrollRuler';
import { SpringTabs } from './ui/SpringTabs';

const GithubTelemetryWidget = lazy(() =>
  import('./LabWidgets').then((m) => ({ default: m.GithubTelemetryWidget }))
);
const LiveSiteViewer = lazy(() =>
  import('./LiveSiteViewer').then((m) => ({ default: m.LiveSiteViewer }))
);
const Ai2048Game = lazy(() =>
  import('./lab/Ai2048Game').then((m) => ({ default: m.Ai2048Game }))
);
const AsciiCameraStudio = lazy(() =>
  import('./lab/AsciiCameraStudio').then((m) => ({ default: m.AsciiCameraStudio }))
);
const FallingSandSandbox = lazy(() =>
  import('./lab/FallingSandSandbox').then((m) => ({ default: m.FallingSandSandbox }))
);
const NeuralPongGame = lazy(() =>
  import('./lab/NeuralPongGame').then((m) => ({ default: m.NeuralPongGame }))
);
const PhysicsBadgeWall = lazy(() =>
  import('./lab/PhysicsBadgeWall').then((m) => ({ default: m.PhysicsBadgeWall }))
);
const ThermalReceiptCard = lazy(() =>
  import('./lab/ThermalReceiptCard').then((m) => ({ default: m.ThermalReceiptCard }))
);
const VisitorSignatureWall = lazy(() =>
  import('./lab/VisitorSignatureWall').then((m) => ({ default: m.VisitorSignatureWall }))
);
const ProjectCardStack = lazy(() =>
  import('./ui/ProjectCardStack').then((m) => ({ default: m.ProjectCardStack }))
);

const WidgetFallback: React.FC<{ minHeight?: string }> = ({ minHeight = 'min-h-[260px]' }) => (
  <div
    className={`kui-panel flex w-full items-center justify-center rounded-2xl ${minHeight}`}
  >
    <span className="font-mono-ui ai-shimmer text-xs tracking-[0.2em]">LOADING MODULE ...</span>
  </div>
);

const ALL_CAT = '__all__';

export const SitesPage: React.FC<{ lang: LangCode }> = ({ lang }) => (
  <motion.div
    key="page-sites"
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.24 }}
    className="mx-auto w-full max-w-[1280px] px-3.5 pb-28 pt-2.5 sm:px-6 sm:pb-24 sm:pt-4 lg:px-8"
  >
    <Suspense fallback={<WidgetFallback minHeight="h-[calc(100dvh-164px)] sm:h-[calc(100vh-146px)]" />}>
      <LiveSiteViewer
        initialSiteId="gblog"
        heightClass="h-[calc(100dvh-164px)] sm:h-[calc(100vh-146px)]"
        lang={lang}
      />
    </Suspense>
  </motion.div>
);

type LabTab = 'ai2048' | 'pong' | 'sand' | 'ascii';

export const LabPage: React.FC<{ theme: ThemeMode; lang: LangCode }> = ({ theme, lang }) => {
  const [tab, setTab] = useState<LabTab>('ai2048');
  const t = TRANSLATIONS[lang];
  const localizedLabTabs: {
    id: LabTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'ai2048', label: t.playTabs.ai2048, icon: LayoutGrid },
    { id: 'pong', label: t.playTabs.pong, icon: Gamepad2 },
    { id: 'sand', label: t.playTabs.sand, icon: Sparkles },
    { id: 'ascii', label: t.playTabs.ascii, icon: Camera },
  ];

  return (
    <motion.div
      key="page-lab"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="mx-auto w-full max-w-4xl space-y-4 px-4 pb-36 pt-5 sm:space-y-5 sm:px-8 sm:pb-28 sm:pt-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">
          {t.playTabs.title}
        </h1>
        <SpringTabs
          layoutId="play-spring-tabs"
          items={localizedLabTabs}
          activeId={tab}
          onChange={setTab}
        />
      </div>

      <ErrorBoundary resetKey={tab}>
        <Suspense fallback={<WidgetFallback minHeight="min-h-[420px]" />}>
          {tab === 'ai2048' && <Ai2048Game lang={lang} />}
          {tab === 'pong' && <NeuralPongGame theme={theme} lang={lang} />}
          {tab === 'sand' && <FallingSandSandbox theme={theme} lang={lang} />}
          {tab === 'ascii' && <AsciiCameraStudio lang={lang} />}
        </Suspense>
      </ErrorBoundary>
    </motion.div>
  );
};

export const WorkPage: React.FC<{
  initialTab?: 'writing' | 'github';
  articles: ArticleItem[];
  lang: LangCode;
  onPreviewUrl: (title: string, url: string) => void;
}> = ({ initialTab = 'writing', articles, lang, onPreviewUrl }) => {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<'writing' | 'github'>(initialTab);
  const [viewMode, setViewMode] = useState<'grid' | 'stack'>('grid');
  const [morphedProject, setMorphedProject] = useState<ProjectItem | null>(null);
  const [hoveredArticle, setHoveredArticle] = useState<{
    article: ArticleItem;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!morphedProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMorphedProject(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [morphedProject]);

  const localizedProjects = useMemo(
    () =>
      PROJECTS.map((p) => {
        const meta = t.projectsMeta[p.id];
        return meta
          ? { ...p, name: meta.name || p.name, summary: meta.summary }
          : p;
      }),
    [t.projectsMeta]
  );

  const [cat, setCat] = useState<string>(ALL_CAT);
  const categories = useMemo(
    () => [ALL_CAT, ...Array.from(new Set(PROJECTS.map((p) => p.category)))],
    []
  );
  const visible = useMemo(
    () =>
      cat === ALL_CAT
        ? localizedProjects
        : localizedProjects.filter((p) => p.category === cat),
    [cat, localizedProjects]
  );

  return (
    <motion.div
      key="page-work"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="mx-auto w-full max-w-5xl px-4 pb-36 pt-5 sm:px-8 sm:pb-28 sm:pt-8"
    >
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <SpringTabs
          layoutId="work-spring-tabs"
          items={[
            { id: 'writing', label: t.workTabs.writing },
            { id: 'github', label: t.workTabs.github },
          ]}
          activeId={tab}
          onChange={setTab}
          size="md"
        />

        {tab === 'writing' ? (
          <a
            href={PROFILE.blog}
            target="_blank"
            rel="noreferrer"
            className="font-mono-ui inline-flex items-center gap-1 text-xs text-[var(--text-2)] hover:text-[var(--text)]"
          >
            gblog.kuilab.cn
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        ) : (
          <a
            href={PROFILE.github}
            target="_blank"
            rel="noreferrer"
            className="font-mono-ui inline-flex items-center gap-1 text-xs text-[var(--text-2)] hover:text-[var(--text)]"
          >
            github.com/linsk27
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {tab === 'github' && (
        <div className="space-y-6">
          <Suspense fallback={<WidgetFallback minHeight="min-h-[220px]" />}>
            <GithubTelemetryWidget showRepos lang={lang} />
          </Suspense>

          {/* Merged Projects Showcase inside GitHub Tab */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <span className="font-mono-ui shrink-0 text-xs font-semibold tracking-wider text-[var(--text)]">
                  {t.workTabs.projects.toUpperCase()}
                </span>
                {viewMode === 'grid' && (
                  <div className="no-scrollbar flex max-w-full flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                    {categories.map((c) => {
                      const active = c === cat;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCat(c)}
                          className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 py-1 text-xs transition ${
                            active
                              ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                          }`}
                        >
                          {c === ALL_CAT ? t.workTabs.all : c}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <SpringTabs
                layoutId="work-view-mode"
                items={[
                  { id: 'grid', label: t.workTabs.grid, icon: LayoutGrid },
                  { id: 'stack', label: t.workTabs.stack, icon: Layers },
                ]}
                activeId={viewMode}
                onChange={setViewMode}
              />
            </div>

            {viewMode === 'stack' ? (
              <Suspense fallback={<WidgetFallback minHeight="min-h-[340px]" />}>
                <ProjectCardStack
                  projects={localizedProjects}
                  lang={lang}
                  onPreviewUrl={onPreviewUrl}
                />
              </Suspense>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((p) => (
                  <motion.div
                    key={p.id}
                    layoutId={`proj-morph-${p.id}`}
                    onClick={() => setMorphedProject(p)}
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--sx', `${e.clientX - rect.left}px`);
                      e.currentTarget.style.setProperty('--sy', `${e.clientY - rect.top}px`);
                    }}
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="kui-panel kui-panel-interactive kui-spotlight-card group flex cursor-pointer flex-col justify-between rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-ui text-[11px] text-[var(--text-3)]">
                          {p.category}
                        </span>
                        <Globe className="h-3.5 w-3.5 text-[var(--text-3)] transition group-hover:text-[var(--text)]" />
                      </div>
                      <h2 className="mt-3 text-base font-semibold text-[var(--text)]">
                        {p.name}
                      </h2>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--text-2)]">
                        {p.summary}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {p.stack.slice(0, 2).map((s) => (
                          <span
                            key={s}
                            className="font-mono-ui text-[10.5px] text-[var(--text-3)]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-0.5 text-xs text-[var(--text-2)] hover:text-[var(--text)]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shared-Element Morphing Project Sheet */}
      <AnimatePresence>
        {morphedProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMorphedProject(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          >
            <motion.div
              layoutId={`proj-morph-${morphedProject.id}`}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-[84vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-solid)] px-5 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--text)]">
                      {morphedProject.name}
                    </span>
                    <span className="font-mono-ui rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--text-3)]">
                      {morphedProject.category}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-2)]">
                    {morphedProject.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={morphedProject.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                  >
                    {t.header.openOriginal}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setMorphedProject(null)}
                    className="cursor-pointer rounded-lg p-1 text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    aria-label="Close project detail"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <iframe
                src={morphedProject.embedUrl}
                title={morphedProject.name}
                className="flex-1 border-0 bg-[var(--bg)]"
                allow="clipboard-write; fullscreen"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {tab === 'writing' && (
        <div
          onMouseLeave={() => setHoveredArticle(null)}
          className="kui-panel relative divide-y divide-[var(--border)] overflow-hidden rounded-2xl"
        >
          {articles.map((article) => (
            <div
              key={article.id}
              onClick={() => onPreviewUrl(article.title, article.url)}
              onMouseEnter={(e) =>
                setHoveredArticle({ article, x: e.clientX, y: e.clientY })
              }
              onMouseMove={(e) =>
                setHoveredArticle({ article, x: e.clientX, y: e.clientY })
              }
              className="group flex cursor-pointer items-center justify-between gap-4 px-5 py-4 transition hover:bg-[var(--surface-hover)]"
            >
              <div className="min-w-0">
                <div className="truncate text-[15px] font-medium text-[var(--text)]">
                  {article.title}
                </div>
                <div className="font-mono-ui mt-1 text-[11px] text-[var(--text-3)]">
                  {article.date}
                </div>
              </div>
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 text-[var(--text-3)] transition group-hover:text-[var(--text)]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          ))}

          {/* Floating Cursor-Following Hover Preview Card (Rauno style) */}
          <AnimatePresence>
            {hoveredArticle && (
              <motion.div
                key={hoveredArticle.article.id}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.14 }}
                style={{
                  left: Math.min(hoveredArticle.x + 18, window.innerWidth - 310),
                  top: Math.max(64, hoveredArticle.y - 108),
                }}
                className="kui-glass pointer-events-none fixed z-50 hidden w-[288px] rounded-xl border border-[var(--border-strong)] p-3.5 shadow-2xl md:block"
              >
                <div className="font-mono-ui flex items-center justify-between text-[10px] text-[var(--text-3)]">
                  <span>{hoveredArticle.article.category}</span>
                  <span>{hoveredArticle.article.date}</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold leading-snug text-[var(--text)]">
                  {hoveredArticle.article.title}
                </div>
                <div className="font-mono-ui mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[10px] text-[var(--text-2)]">
                  <span>GBLOG · RSS</span>
                  <span>{t.workTabs.readHereHint}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

export const AboutPage: React.FC<{
  lang: LangCode;
  onAskResume: () => void;
  onNavigate: (route: PageRoute) => void;
}> = ({ lang, onAskResume, onNavigate }) => {
  const t = TRANSLATIONS[lang];
  const sections = useMemo(
    () => [
      { id: 'about-pass', label: t.aboutRuler[0] },
      { id: 'about-guestbook', label: t.aboutRuler[1] },
      { id: 'about-physics', label: t.aboutRuler[2] },
    ],
    [t.aboutRuler]
  );

  return (
    <motion.div
      key="page-about"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="mx-auto w-full max-w-5xl space-y-5 px-4 pb-40 pt-5 sm:space-y-6 sm:px-8 sm:pb-32 sm:pt-8"
    >
      <MagneticScrollRuler sections={sections} />

      {/* Section 01: Unified Identity Pass + Editorial Profile Overview */}
      <section
        id="about-pass"
        className="grid scroll-mt-20 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch"
      >
        <div className="lg:col-span-5">
          <Suspense fallback={<WidgetFallback minHeight="min-h-[360px]" />}>
            <ThermalReceiptCard lang={lang} />
          </Suspense>
        </div>

        <div className="kui-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-ui text-[11px] font-semibold tracking-[0.18em] text-[var(--text-3)]">
                {t.aboutProfile.badge}
              </span>
              <span className="font-mono-ui text-[11px] text-[var(--text-3)]">
                {t.resume.location}
              </span>
            </div>

            <blockquote className="border-l-2 border-[var(--text)] pl-3.5 text-base font-semibold leading-snug text-[var(--text)]">
              “{t.aboutProfile.motto}”
            </blockquote>

            <p className="text-xs leading-relaxed text-[var(--text-2)]">
              {t.aboutProfile.bio}
            </p>

            {/* 4 Core Focus Pillars */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {RESUME.focusAreas.map((area) => (
                <div
                  key={area.group}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3"
                >
                  <div className="font-mono-ui text-[10.5px] font-semibold text-[var(--text)]">
                    {area.group}
                  </div>
                  <div className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-3)]">
                    {area.items.slice(0, 4).join(' · ')}
                  </div>
                </div>
              ))}
            </div>

            {/* Now Strip */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
              <div className="font-mono-ui mb-2 text-[10.5px] font-semibold tracking-wider text-[var(--text-3)]">
                {t.aboutProfile.nowTitle}
              </div>
              <ul className="space-y-1.5">
                {t.aboutProfile.nowItems.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-2)]"
                  >
                    <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[var(--text)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              onClick={onAskResume}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--invert-bg)] px-3.5 py-2 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
            >
              <FileText className="h-3.5 w-3.5" />
              {t.aboutProfile.askMeBtn}
            </button>
            <a
              href="/resume.pdf"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] px-3.5 py-2 text-xs text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
            >
              {t.resume.viewPdf}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('sites')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 py-2 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <Globe className="h-3.5 w-3.5" />
              {t.aboutProfile.openSitesBtn}
            </button>
          </div>
        </div>
      </section>

      {/* Section 02: Full-Width Vector Signature Guestbook */}
      <section id="about-guestbook" className="scroll-mt-20">
        <Suspense fallback={<WidgetFallback minHeight="min-h-[280px]" />}>
          <VisitorSignatureWall lang={lang} />
        </Suspense>
      </section>

      {/* Section 03: Full-Width 2D Rigid-Body Physics Wall */}
      <section id="about-physics" className="scroll-mt-20">
        <Suspense fallback={<WidgetFallback minHeight="min-h-[280px]" />}>
          <PhysicsBadgeWall lang={lang} />
        </Suspense>
      </section>
    </motion.div>
  );
};
