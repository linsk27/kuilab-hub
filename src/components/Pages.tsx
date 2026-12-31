import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowUpRight,
  Camera,
  FileText,
  Gamepad2,
  Globe,
  IdCard,
  Layers,
  LayoutGrid,
  LayoutList,
  ReceiptText,
  Rows2,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { LAB_FEATURES } from '../config/labFeatures';
import { PROFILE, PROJECTS, RESUME } from '../data/knowledge';
import { TRANSLATIONS } from '../i18n/translations';
import type { ArticleItem, LangCode, PageRoute, ProjectItem, ThemeMode } from '../types/kui';
import { DEFAULT_FLUID_CONFIG, type FluidShaderConfig } from '../utils/fluidShader';
import {
  DEFAULT_WRITING_COVER,
  isImageAlreadyLoaded,
  markImageLoaded,
  resolveArticleCoverUrl,
} from '../utils/imageUrl';
import { sfx } from '../utils/sfx';
import { ArticleReader } from './ArticleReader';
import { ErrorBoundary } from './ErrorBoundary';
import { InteractiveTiltCard } from './ui/InteractiveTiltCard';
import { MagneticScrollRuler } from './ui/MagneticScrollRuler';
import { SpringTabs } from './ui/SpringTabs';
import { XiaokuiSketchLoader } from './ui/XiaokuiSketchLoader';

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
const LanyardPass3D = lazy(() =>
  import('./lab/LanyardPass3D').then((m) => ({ default: m.LanyardPass3D }))
);
const FluidShaderLab = lazy(() =>
  import('./lab/FluidShaderLab').then((m) => ({ default: m.FluidShaderLab }))
);
const VisitorSignatureWall = lazy(() =>
  import('./lab/VisitorSignatureWall').then((m) => ({ default: m.VisitorSignatureWall }))
);
const ProjectCardStack = lazy(() =>
  import('./ui/ProjectCardStack').then((m) => ({ default: m.ProjectCardStack }))
);
const WorkDomeGallery3D = lazy(() =>
  import('./lab/WorkDomeGallery3D').then((m) => ({ default: m.WorkDomeGallery3D }))
);

const WidgetFallback: React.FC<{ minHeight?: string; lang?: LangCode }> = ({
  minHeight = 'min-h-[260px]',
  lang = 'zh',
}) => (
  <div
    className={`kui-panel flex w-full items-center justify-center overflow-hidden rounded-2xl ${minHeight}`}
  >
    <XiaokuiSketchLoader variant="full" lang={lang} />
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
    className="mx-auto w-full max-w-[1280px] overflow-hidden px-3.5 pb-20 pt-2 sm:px-6 sm:pb-20 sm:pt-3 lg:px-8"
  >
    <Suspense fallback={<WidgetFallback minHeight="h-[calc(100dvh-164px)] sm:h-[calc(100vh-158px)]" />}>
      <LiveSiteViewer
        initialSiteId="gblog"
        heightClass="h-[calc(100dvh-164px)] sm:h-[calc(100vh-158px)]"
        lang={lang}
      />
    </Suspense>
  </motion.div>
);

type LabTab = 'ai2048' | 'pong' | 'sand' | 'ascii' | 'fluid';

const FLUID_TAB_LABEL: Record<LangCode, string> = {
  zh: '流体着色',
  en: 'Fluid GL',
  ja: '流体GL',
  fr: 'Fluide GL',
};

export const LabPage: React.FC<{
  theme: ThemeMode;
  lang: LangCode;
  fluidConfig?: FluidShaderConfig;
  isFluidBackdrop?: boolean;
  onChangeFluidConfig?: (next: FluidShaderConfig) => void;
  onToggleFluidBackdrop?: (enable: boolean) => void;
}> = ({
  theme,
  lang,
  fluidConfig = DEFAULT_FLUID_CONFIG,
  isFluidBackdrop = false,
  onChangeFluidConfig,
  onToggleFluidBackdrop,
}) => {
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
    ...(LAB_FEATURES.FLUID_SHADER_LAB
      ? [{ id: 'fluid' as LabTab, label: FLUID_TAB_LABEL[lang], icon: Waves }]
      : []),
  ];

  return (
    <motion.div
      key="page-lab"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-36 pt-5 sm:space-y-5 sm:px-8 sm:pb-28 sm:pt-7"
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
          {tab === 'fluid' && LAB_FEATURES.FLUID_SHADER_LAB && (
            <FluidShaderLab
              theme={theme}
              lang={lang}
              config={fluidConfig}
              isLiveBackdrop={isFluidBackdrop}
              onChangeConfig={(next) => onChangeFluidConfig?.(next)}
              onApplyAsBackdrop={(enable) => onToggleFluidBackdrop?.(enable)}
            />
          )}
        </Suspense>
      </ErrorBoundary>
    </motion.div>
  );
};

const ArticleCover: React.FC<{
  article: ArticleItem;
  index: number;
  lang: LangCode;
  variant?: 'editorial' | 'grid' | 'list';
}> = ({ article, index, lang, variant = 'grid' }) => {
  const resolved = resolveArticleCoverUrl(article.cover);
  const [src, setSrc] = useState<string>(resolved);
  const [loaded, setLoaded] = useState<boolean>(() => isImageAlreadyLoaded(resolved));
  const [instantReveal, setInstantReveal] = useState<boolean>(() => isImageAlreadyLoaded(resolved));
  const boxRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const idxLabel = String(index + 1).padStart(2, '0');
  const enableParallax = LAB_FEATURES.SMOOTH_SCROLL_PARALLAX && variant !== 'list';
  const { scrollYProgress } = useScroll({
    target: boxRef,
    offset: ['start end', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

  useEffect(() => {
    const next = resolveArticleCoverUrl(article.cover);
    const cached = isImageAlreadyLoaded(next);
    setSrc(next);
    setLoaded(cached);
    setInstantReveal(cached);
  }, [article.cover]);

  // Instant reveal for cached images + viewport-gated stall guard (never clobbers off-screen lazy images!)
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      markImageLoaded(src);
      setLoaded(true);
      return;
    }
    if (loaded || src === DEFAULT_WRITING_COVER) return;

    let timer: number | null = null;
    const armFallback = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        setSrc(DEFAULT_WRITING_COVER);
      }, 9500);
    };

    const el = boxRef.current;
    if (el && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            armFallback();
            io.disconnect();
          }
        },
        { rootMargin: '120px' }
      );
      io.observe(el);
      return () => {
        io.disconnect();
        if (timer !== null) window.clearTimeout(timer);
      };
    }

    armFallback();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [src, loaded]);

  const isDefault = src === DEFAULT_WRITING_COVER;

  const sizeClass =
    variant === 'editorial'
      ? 'aspect-[16/10] w-full md:aspect-auto md:h-full'
      : variant === 'list'
        ? 'h-[68px] w-[108px] shrink-0 rounded-xl sm:h-[78px] sm:w-[132px]'
        : 'aspect-[16/10] w-full';

  return (
    <motion.div
      ref={boxRef}
      layoutId={`article-cover-${article.id}`}
      transition={{ type: 'spring', stiffness: 280, damping: 29, mass: 0.85 }}
      className={`relative overflow-hidden bg-[var(--surface-solid)] ${sizeClass}`}
    >
      {/* Cute 2D Xiaokui Live Sketching Placeholder while image downloads */}
      {!loaded && (
        <div className="absolute inset-0 z-10">
          <XiaokuiSketchLoader
            variant={variant === 'list' ? 'mini' : 'compact'}
            lang={lang}
          />
        </div>
      )}

      <motion.div
        style={enableParallax ? { y: parallaxY } : undefined}
        className={
          enableParallax
            ? 'absolute -inset-y-[8%] inset-x-0 will-change-transform'
            : 'absolute inset-0'
        }
      >
        <img
          ref={imgRef}
          src={src}
          alt={article.title}
          loading={index < 4 ? 'eager' : 'lazy'}
          fetchPriority={index < 2 ? 'high' : 'auto'}
          decoding="async"
          onLoad={() => {
            markImageLoaded(src);
            setLoaded(true);
          }}
          onError={() => {
            if (src !== DEFAULT_WRITING_COVER) {
              setSrc(DEFAULT_WRITING_COVER);
            } else {
              setLoaded(true);
            }
          }}
          className={`h-full w-full object-cover ${
            instantReveal ? '' : 'transition-opacity duration-300 ease-out'
          } ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </motion.div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/26 via-transparent to-black/8"
      />
      {variant !== 'list' && (
        <span className="font-mono-ui absolute left-3 top-3 z-20 rounded-full border border-white/20 bg-black/55 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-white backdrop-blur-md">
          {variant === 'editorial' && index === 0
            ? `${idxLabel} · LATEST`
            : `${idxLabel} · ${article.category}`}
        </span>
      )}
      {isDefault && loaded && variant !== 'list' && (
        <span className="font-mono-ui pointer-events-none absolute bottom-2.5 right-3 z-20 text-[9.5px] tracking-[0.18em] text-white/55">
          DEFAULT COVER
        </span>
      )}
    </motion.div>
  );
};

type WritingLayout = 'editorial' | 'grid' | 'list' | 'dome';

export const WorkPage: React.FC<{
  initialTab?: 'writing' | 'github';
  articles: ArticleItem[];
  lang: LangCode;
  onPreviewUrl: (title: string, url: string) => void;
  onAskAbout?: (prompt: string) => void;
}> = ({ initialTab = 'writing', articles, lang, onPreviewUrl, onAskAbout }) => {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<'writing' | 'github'>(initialTab);
  const [viewMode, setViewMode] = useState<'grid' | 'stack'>('grid');
  const [activeArticle, setActiveArticle] = useState<ArticleItem | null>(null);
  const [writingLayout, setWritingLayout] = useState<WritingLayout>(() => {
    if (typeof window === 'undefined') return 'editorial';
    const saved = window.localStorage.getItem('kui-writing-layout');
    return saved === 'grid' || saved === 'list' || saved === 'editorial' || saved === 'dome'
      ? saved
      : 'editorial';
  });
  const [morphedProject, setMorphedProject] = useState<ProjectItem | null>(null);
  const [articleCat, setArticleCat] = useState<string>(ALL_CAT);

  const handleChangeWritingLayout = (next: WritingLayout) => {
    setWritingLayout(next);
    try {
      window.localStorage.setItem('kui-writing-layout', next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setTab(initialTab);
    setActiveArticle(null);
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

  const articleCategories = useMemo(
    () => [ALL_CAT, ...Array.from(new Set(articles.map((a) => a.category).filter(Boolean)))],
    [articles]
  );
  const visibleArticles = useMemo(
    () =>
      articleCat === ALL_CAT
        ? articles
        : articles.filter((a) => a.category === articleCat),
    [articleCat, articles]
  );

  const openArticle = (article: ArticleItem) => {
    sfx.tick(720, 0.024);
    setActiveArticle(article);
  };

  return (
    <LayoutGroup id="work-writing-morph">
      {tab === 'writing' && activeArticle ? (
        <ArticleReader
          article={activeArticle}
          allArticles={articles}
          lang={lang}
          onBack={() => setActiveArticle(null)}
          onSelectArticle={(next) => setActiveArticle(next)}
          onAskAbout={(prompt) => {
            setActiveArticle(null);
            if (onAskAbout) onAskAbout(prompt);
            else onPreviewUrl(activeArticle.title, activeArticle.url);
          }}
        />
      ) : (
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
                {visible.map((p, idx) => (
                  <InteractiveTiltCard
                    key={p.id}
                    index={idx}
                    tiltMax={3.4}
                    layoutId={`proj-morph-${p.id}`}
                    onClick={() => setMorphedProject(p)}
                    data-cursor="OPEN"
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
                  </InteractiveTiltCard>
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
        <div className="space-y-5">
          {/* Toolbar: Category Filter Pills + 3-Mode Layout Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="no-scrollbar flex min-w-0 max-w-full flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {articleCategories.length > 2 &&
                articleCategories.map((c) => {
                  const active = c === articleCat;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setArticleCat(c)}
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

            <SpringTabs
              layoutId="writing-layout-mode"
              items={[
                { id: 'editorial' as WritingLayout, label: t.workTabs.editorial, icon: Rows2 },
                { id: 'grid' as WritingLayout, label: t.workTabs.grid, icon: LayoutGrid },
                { id: 'list' as WritingLayout, label: t.workTabs.list, icon: LayoutList },
                {
                  id: 'dome' as WritingLayout,
                  label:
                    lang === 'zh'
                      ? '3D 穹顶'
                      : lang === 'ja'
                        ? '3D ドーム'
                        : lang === 'fr'
                          ? 'Dôme 3D'
                          : '3D Dome',
                  icon: Globe,
                },
              ]}
              activeId={writingLayout}
              onChange={handleChangeWritingLayout}
            />
          </div>

          {/* Animated 4-Layout Writing Stage */}
          <AnimatePresence mode="wait">
            {/* Layout 0: Interactive 3D Spherical Dome Gallery */}
            {writingLayout === 'dome' && (
              <motion.div
                key={`writing-dome-${articleCat}`}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.24 }}
              >
                <Suspense fallback={<WidgetFallback minHeight="min-h-[430px]" />}>
                  <WorkDomeGallery3D
                    articles={visibleArticles}
                    lang={lang}
                    onSelectArticle={openArticle}
                  />
                </Suspense>
              </motion.div>
            )}

            {/* Layout 1: Alternating Left-Image / Right-Image Editorial Magazine Rows (Strictly Uniform Desktop Height) */}
            {writingLayout === 'editorial' && (
              <motion.div
                key={`writing-editorial-${articleCat}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-4"
              >
                {visibleArticles.map((article, idx) => {
                  const imageRight = idx % 2 === 1;
                  return (
                    <InteractiveTiltCard
                      key={article.id}
                      index={idx}
                      tiltMax={2.2}
                      onClick={() => openArticle(article)}
                      data-cursor="READ"
                      className="kui-panel kui-panel-interactive kui-spotlight-card group grid cursor-pointer grid-cols-1 overflow-hidden rounded-2xl md:h-[268px] md:grid-cols-12"
                    >
                      <div
                        className={`overflow-hidden md:col-span-6 md:h-full lg:col-span-7 ${
                          imageRight ? 'md:order-2' : 'md:order-1'
                        }`}
                      >
                        <ArticleCover article={article} index={idx} lang={lang} variant="editorial" />
                      </div>

                      <div
                        className={`flex min-h-0 flex-col justify-between gap-3 overflow-hidden p-5 sm:p-6 md:col-span-6 md:h-full lg:col-span-5 ${
                          imageRight
                            ? 'md:order-1 md:border-r md:border-[var(--border)]'
                            : 'md:order-2 md:border-l md:border-[var(--border)]'
                        }`}
                      >
                        <div className="min-h-0 space-y-2.5">
                          <div className="font-mono-ui flex items-center justify-between gap-2 text-[11px] text-[var(--text-3)]">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="font-semibold text-[var(--text)]">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="opacity-40">/</span>
                              <span className="rounded-md border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--text-2)]">
                                {article.category}
                              </span>
                            </span>
                            <span>{article.date}</span>
                          </div>

                          <motion.h2
                            layoutId={`article-title-${article.id}`}
                            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                            className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-[var(--text)] sm:text-[17px]"
                          >
                            {article.title}
                          </motion.h2>

                          {article.summary && (
                            <p className="line-clamp-3 text-xs leading-relaxed text-[var(--text-2)] sm:text-[13px]">
                              {article.summary}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center justify-between border-t border-[var(--border)] pt-3">
                          <span className="font-mono-ui text-[11px] text-[var(--text-3)] transition-colors group-hover:text-[var(--text-2)]">
                            {t.workTabs.readHereHint}
                          </span>
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                          >
                            <span>GBlog</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    </InteractiveTiltCard>
                  );
                })}
              </motion.div>
            )}

            {/* Layout 2: 3-Column Bento Visual Cover Grid with Spring 3D Tilt & Specular Glare */}
            {writingLayout === 'grid' && (
              <motion.div
                key={`writing-grid-${articleCat}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {visibleArticles.map((article, idx) => (
                  <InteractiveTiltCard
                    key={article.id}
                    index={idx}
                    tiltMax={3.4}
                    onClick={() => openArticle(article)}
                    data-cursor="READ"
                    className="kui-panel kui-panel-interactive kui-spotlight-card group flex cursor-pointer flex-col overflow-hidden rounded-2xl"
                  >
                    <ArticleCover article={article} index={idx} lang={lang} variant="grid" />

                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="space-y-1.5">
                        <div className="font-mono-ui flex items-center justify-between text-[10.5px] text-[var(--text-3)]">
                          <span>{String(idx + 1).padStart(2, '0')}</span>
                          <span>{article.date}</span>
                        </div>

                        <motion.h3
                          layoutId={`article-title-${article.id}`}
                          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                          className="line-clamp-2 text-[14.5px] font-semibold leading-snug tracking-tight text-[var(--text)]"
                        >
                          {article.title}
                        </motion.h3>

                        {article.summary && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-3)]">
                            {article.summary}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5">
                        <span className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
                          gblog.kuilab.cn
                        </span>
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={t.header.openOriginal}
                          className="text-[var(--text-3)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text)]"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </a>
                      </div>
                    </div>
                  </InteractiveTiltCard>
                ))}
              </motion.div>
            )}

            {/* Layout 3: Sculpted Micro-Elevated Editorial Index List (with shared-element cover & title morph!) */}
            {writingLayout === 'list' && (
              <motion.div
                key={`writing-list-${articleCat}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-2.5"
              >
                {visibleArticles.map((article, idx) => (
                  <motion.article
                    key={article.id}
                    initial={{ opacity: 0, y: 10, filter: 'blur(3px)' }}
                    whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    viewport={{ once: true, amount: 0.1 }}
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.99 }}
                    transition={{
                      duration: 0.26,
                      delay: Math.min(idx * 0.03, 0.2),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--sx', `${e.clientX - rect.left}px`);
                      e.currentTarget.style.setProperty('--sy', `${e.clientY - rect.top}px`);
                    }}
                    onClick={() => openArticle(article)}
                    className="kui-panel kui-panel-interactive kui-spotlight-card group relative flex cursor-pointer items-center gap-3.5 overflow-hidden rounded-2xl px-3.5 py-3 sm:gap-4 sm:px-4 sm:py-3.5"
                  >
                    {/* Subtle Left Edge Hover Sweep Indicator */}
                    <span
                      aria-hidden="true"
                      className="absolute bottom-3 left-0 top-3 w-[3px] origin-center scale-y-0 rounded-r-full bg-[var(--text)] transition-transform duration-200 ease-out group-hover:scale-y-100"
                    />

                    <ArticleCover article={article} index={idx} lang={lang} variant="list" />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-mono-ui flex items-center gap-2 text-[10.5px] text-[var(--text-3)]">
                        <span className="font-semibold text-[var(--text-2)]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="rounded-md border border-[var(--border)] bg-[var(--bg)]/60 px-1.5 py-0.5 text-[9.5px] text-[var(--text-2)]">
                          {article.category}
                        </span>
                        <span>{article.date}</span>
                      </div>

                      <motion.h3
                        layoutId={`article-title-${article.id}`}
                        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                        className="truncate text-sm font-semibold tracking-tight text-[var(--text)] sm:text-[15.5px]"
                      >
                        {article.title}
                      </motion.h3>

                      {article.summary && (
                        <p className="hidden truncate text-xs text-[var(--text-3)] sm:block">
                          {article.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono-ui hidden translate-x-1 rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-2.5 py-1 text-[10.5px] text-[var(--text-2)] opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 md:inline-flex">
                        {t.workTabs.previewHere}
                      </span>
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={t.header.openOriginal}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-[var(--text-3)] transition group-hover:border-[var(--border)] group-hover:bg-[var(--bg)]/60 group-hover:text-[var(--text)]"
                      >
                        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </a>
                    </div>
                  </motion.article>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
        </motion.div>
      )}
    </LayoutGroup>
  );
};

export const AboutPage: React.FC<{
  lang: LangCode;
  onAskResume: () => void;
  onNavigate: (route: PageRoute) => void;
}> = ({ lang, onAskResume, onNavigate }) => {
  const t = TRANSLATIONS[lang];
  const [passMode, setPassMode] = useState<'lanyard' | 'receipt'>(
    LAB_FEATURES.LANYARD_PASS ? 'lanyard' : 'receipt'
  );
  const sections = useMemo(
    () => [
      { id: 'about-pass', label: t.aboutRuler[0] },
      { id: 'about-guestbook', label: t.aboutRuler[1] },
      { id: 'about-physics', label: t.aboutRuler[2] },
    ],
    [t.aboutRuler]
  );

  const passToggleCopy: Record<LangCode, { lanyard: string; receipt: string }> = {
    zh: { lanyard: '3D 挂牌', receipt: '热敏名片' },
    en: { lanyard: '3D Badge', receipt: 'Receipt' },
    ja: { lanyard: '3D バッジ', receipt: 'レシート' },
    fr: { lanyard: 'Badge 3D', receipt: 'Ticket' },
  };

  const localizedFocusAreas: Record<LangCode, { group: string; items: string[] }[]> = {
    zh: RESUME.focusAreas,
    en: [
      { group: 'Frontend', items: ['Vue 2/3', 'React', 'Nuxt 3', 'TypeScript'] },
      { group: 'AI Engineering', items: ['AI Agent', 'RAG', 'Embedding', 'Vector Search'] },
      { group: 'Backend & Tooling', items: ['Flask', 'MySQL', 'RESTful API', 'Vite / Nginx'] },
      { group: 'Visualization', items: ['Three.js', 'ECharts', 'Canvas / 3D', 'WebGL'] },
    ],
    ja: [
      { group: 'フロントエンド', items: ['Vue 2/3', 'React', 'Nuxt 3', 'TypeScript'] },
      { group: 'AI アプリ開発', items: ['AI Agent', 'RAG', 'Embedding', 'ベクトル検索'] },
      { group: 'バックエンド・基盤', items: ['Flask', 'MySQL', 'RESTful API', 'Vite / Nginx'] },
      { group: 'ビジュアライゼーション', items: ['Three.js', 'ECharts', 'Canvas / 3D', 'WebGL'] },
    ],
    fr: [
      { group: 'Frontend', items: ['Vue 2/3', 'React', 'Nuxt 3', 'TypeScript'] },
      { group: 'Ingénierie IA', items: ['Agent IA', 'RAG', 'Embedding', 'Recherche vectorielle'] },
      { group: 'Backend & Outils', items: ['Flask', 'MySQL', 'API REST', 'Vite / Nginx'] },
      { group: 'Visualisation', items: ['Three.js', 'ECharts', 'Canvas / 3D', 'WebGL'] },
    ],
  };

  return (
    <motion.div
      key="page-about"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="mx-auto w-full max-w-5xl space-y-12 px-4 pb-44 pt-4 sm:space-y-16 sm:px-8 sm:pb-36 sm:pt-8"
    >
      <MagneticScrollRuler sections={sections} />

      {/* Section 01: Open Editorial Hero — Frameless Hanging 3D Lanyard (Left) + Airy Typographic Profile (Right) */}
      <section
        id="about-pass"
        className="grid scroll-mt-20 grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10"
      >
        <div className="relative flex flex-col lg:col-span-5">
          <Suspense fallback={<WidgetFallback minHeight="min-h-[430px]" />}>
            {passMode === 'lanyard' && LAB_FEATURES.LANYARD_PASS ? (
              <LanyardPass3D lang={lang} />
            ) : (
              <ThermalReceiptCard lang={lang} />
            )}
          </Suspense>

          {LAB_FEATURES.LANYARD_PASS && (
            <div className="mt-2 flex justify-center">
              <div className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)]/80 p-0.5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    sfx.tick(700, 0.02);
                    setPassMode('lanyard');
                  }}
                  className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[10px] transition ${
                    passMode === 'lanyard'
                      ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'text-[var(--text-3)] hover:text-[var(--text)]'
                  }`}
                >
                  <IdCard className="h-3 w-3" />
                  <span>{passToggleCopy[lang].lanyard}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.tick(640, 0.02);
                    setPassMode('receipt');
                  }}
                  className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[10px] transition ${
                    passMode === 'receipt'
                      ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'text-[var(--text-3)] hover:text-[var(--text)]'
                  }`}
                >
                  <ReceiptText className="h-3 w-3" />
                  <span>{passToggleCopy[lang].receipt}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right 7 Columns: Open Borderless Editorial Profile (no heavy box-in-box clutter) */}
        <div className="flex flex-col justify-center space-y-6 lg:col-span-7 lg:pl-2">
          <div className="space-y-3">
            <div className="font-mono-ui flex items-center gap-3 text-[11px] tracking-[0.18em] text-[var(--text-3)]">
              <span>{t.aboutProfile.badge}</span>
              <span className="h-px w-6 bg-[var(--border-strong)]" aria-hidden="true" />
              <span>{t.resume.location}</span>
            </div>

            <h1 className="text-2xl font-bold leading-snug tracking-tight text-[var(--text)] sm:text-[30px]">
              “{t.aboutProfile.motto}”
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[var(--text-2)]">
              {t.aboutProfile.bio}
            </p>
          </div>

          {/* Hairline 2x2 Focus Matrix (no chunky nested boxes) */}
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 border-y border-[var(--border)] py-5 sm:grid-cols-2">
            {localizedFocusAreas[lang].map((area, idx) => (
              <div key={area.group} className="space-y-1">
                <div className="font-mono-ui flex items-center gap-2 text-[11px] font-semibold text-[var(--text)]">
                  <span className="text-[10px] text-[var(--text-3)]">0{idx + 1}</span>
                  <span>{area.group}</span>
                </div>
                <div className="text-xs leading-relaxed text-[var(--text-3)]">
                  {area.items.slice(0, 4).join(' · ')}
                </div>
              </div>
            ))}
          </div>

          {/* Airy Now Timeline */}
          <div className="space-y-2">
            <div className="font-mono-ui text-[10.5px] font-semibold tracking-[0.16em] text-[var(--text-3)]">
              {t.aboutProfile.nowTitle}
            </div>
            <ul className="space-y-1.5">
              {t.aboutProfile.nowItems.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--text-2)]"
                >
                  <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Clean Primary Action Row */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onAskResume}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--invert-bg)] px-4 py-2 text-xs font-medium text-[var(--invert-text)] shadow-sm transition hover:opacity-90"
            >
              <FileText className="h-3.5 w-3.5" />
              {t.aboutProfile.askMeBtn}
            </button>
            <a
              href="/resume.pdf"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/80 px-4 py-2 text-xs text-[var(--text)] backdrop-blur-md transition hover:bg-[var(--surface-hover)]"
            >
              {t.resume.viewPdf}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('sites')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <Globe className="h-3.5 w-3.5" />
              {t.aboutProfile.openSitesBtn}
            </button>
          </div>
        </div>
      </section>

      {/* Section 02: Vector Signature Guestbook with Clean Editorial Eyebrow */}
      <section id="about-guestbook" className="scroll-mt-20 space-y-3">
        <div className="font-mono-ui flex items-center gap-3 text-[10.5px] tracking-[0.18em] text-[var(--text-3)]">
          <span>02</span>
          <span className="h-px w-6 bg-[var(--border-strong)]" aria-hidden="true" />
          <span>{t.aboutRuler[1]}</span>
        </div>
        <Suspense fallback={<WidgetFallback minHeight="min-h-[280px]" />}>
          <VisitorSignatureWall lang={lang} />
        </Suspense>
      </section>

      {/* Section 03: 2D Rigid-Body Physics Wall with Clean Editorial Eyebrow */}
      <section id="about-physics" className="scroll-mt-20 space-y-3">
        <div className="font-mono-ui flex items-center gap-3 text-[10.5px] tracking-[0.18em] text-[var(--text-3)]">
          <span>03</span>
          <span className="h-px w-6 bg-[var(--border-strong)]" aria-hidden="true" />
          <span>{t.aboutRuler[2]}</span>
        </div>
        <Suspense fallback={<WidgetFallback minHeight="min-h-[280px]" />}>
          <PhysicsBadgeWall lang={lang} />
        </Suspense>
      </section>
    </motion.div>
  );
};
