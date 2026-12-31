import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';
import type { ArticleItem, LangCode } from '../types/kui';
import { resolveArticleCoverUrl } from '../utils/imageUrl';
import { sfx } from '../utils/sfx';
import { XiaokuiSketchLoader } from './ui/XiaokuiSketchLoader';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

interface LoadedArticle {
  title: string;
  subtitle: string;
  category: string;
  date: string;
  cover: string;
  url: string;
  readMinutes: number;
  toc: TocItem[];
  html: string;
}

interface ArticleReaderProps {
  article: ArticleItem;
  allArticles: ArticleItem[];
  lang: LangCode;
  onBack: () => void;
  onSelectArticle: (next: ArticleItem) => void;
  onAskAbout: (prompt: string) => void;
}

const DEFAULT_COVER = '/writing-default-cover.svg';

const READER_COPY: Record<
  LangCode,
  {
    back: string;
    original: string;
    askAi: string;
    askPrompt: (title: string) => string;
    readTime: (m: number) => string;
    tocTitle: string;
    loading: string;
    error: string;
    prev: string;
    next: string;
  }
> = {
  zh: {
    back: '返回文章',
    original: '原文',
    askAi: '让小葵总结',
    askPrompt: (title) => `帮我用要点总结一下文章《${title}》的核心内容和亮点`,
    readTime: (m) => `约 ${m} 分钟阅读`,
    tocTitle: '本文目录',
    loading: '正在同步全文排版…',
    error: '暂时无法拉取全文，可直接访问原站阅读。',
    prev: '上一篇',
    next: '下一篇',
  },
  en: {
    back: 'Back to Writing',
    original: 'Original',
    askAi: 'Ask Kui-chan',
    askPrompt: (title) => `Summarize the key takeaways of the article "${title}" in concise bullet points`,
    readTime: (m) => `${m} min read`,
    tocTitle: 'ON THIS PAGE',
    loading: 'Loading article typography…',
    error: 'Unable to load full content right now. Open original post instead.',
    prev: 'Previous',
    next: 'Next',
  },
  ja: {
    back: '記事一覧へ戻る',
    original: '元記事',
    askAi: '小葵に要約を聞く',
    askPrompt: (title) => `記事「${title}」の要点と見どころを簡潔にまとめて`,
    readTime: (m) => `約 ${m} 分`,
    tocTitle: '目次',
    loading: '本文を読み込み中…',
    error: '本文を取得できませんでした。元記事をご覧ください。',
    prev: '前の記事',
    next: '次の記事',
  },
  fr: {
    back: 'Retour aux articles',
    original: 'Original',
    askAi: 'Résumer avec Kui-chan',
    askPrompt: (title) => `Résume les points essentiels de l'article « ${title} »`,
    readTime: (m) => `${m} min de lecture`,
    tocTitle: 'SOMMAIRE',
    loading: 'Chargement de l’article…',
    error: 'Impossible de charger le contenu complet. Ouvrez l’article original.',
    prev: 'Précédent',
    next: 'Suivant',
  },
};

function resolveCover(raw?: string): string {
  return resolveArticleCoverUrl(raw);
}

const articleCache = new Map<string, LoadedArticle>();

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  article,
  allArticles,
  lang,
  onBack,
  onSelectArticle,
  onAskAbout,
}) => {
  const copy = READER_COPY[lang];
  const [loaded, setLoaded] = useState<LoadedArticle | null>(
    () => articleCache.get(article.url) || null
  );
  const [loading, setLoading] = useState<boolean>(() => !articleCache.has(article.url));
  const [error, setError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeToc, setActiveToc] = useState<string>('');
  const [zoomImg, setZoomImg] = useState<{ src: string; alt: string } | null>(null);
  const [coverSrc, setCoverSrc] = useState<string>(() => resolveCover(article.cover));
  const [coverLoaded, setCoverLoaded] = useState<boolean>(false);
  const [slideDir, setSlideDir] = useState<1 | -1 | 0>(0);

  const proseRef = useRef<HTMLDivElement | null>(null);
  const coverImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setCoverSrc(resolveCover(article.cover));
    setCoverLoaded(false);
    setError(false);
    setActiveToc('');
    setProgress(0);

    // Scroll main scroll container or window back to top cleanly
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTo({ top: 0 });

    const cached = articleCache.get(article.url);
    if (cached) {
      setLoaded(cached);
      setLoading(false);
      if (cached.cover) setCoverSrc(resolveCover(cached.cover));
      return;
    }

    let cancelled = false;
    setLoaded(null);
    setLoading(true);

    fetch(`/api/gblog?url=${encodeURIComponent(article.url)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && data.article?.html) {
          articleCache.set(article.url, data.article);
          setLoaded(data.article);
          if (data.article.cover) setCoverSrc(resolveCover(data.article.cover));
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [article.url, article.cover]);

  // Stall-proof cover banner check (6.5s timeout -> local default cover)
  useEffect(() => {
    const img = coverImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setCoverLoaded(true);
      return;
    }
    if (coverLoaded || coverSrc === DEFAULT_COVER) return;
    const timer = window.setTimeout(() => setCoverSrc(DEFAULT_COVER), 6500);
    return () => window.clearTimeout(timer);
  }, [coverSrc, coverLoaded]);

  // Enhance all inline prose images with graceful fade-in & broken-image fallback
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !loaded) return;
    const imgs = Array.from(root.querySelectorAll('img'));
    const cleanups: (() => void)[] = [];
    for (const img of imgs) {
      if (img.complete && img.naturalWidth > 0) {
        img.style.opacity = '1';
        continue;
      }
      img.style.opacity = '0.18';
      img.style.transition = 'opacity 320ms ease';
      const onLoad = () => {
        img.style.opacity = '1';
      };
      const onError = () => {
        if (!img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = '1';
          img.src = DEFAULT_COVER;
        }
        img.style.opacity = '1';
      };
      const timer = window.setTimeout(() => {
        if (!img.complete || img.naturalWidth === 0) onError();
      }, 7500);
      img.addEventListener('load', onLoad, { once: true });
      img.addEventListener('error', onError, { once: true });
      cleanups.push(() => {
        window.clearTimeout(timer);
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [loaded]);

  // Mount interactive hover Copy buttons onto every <pre> code block inside the article prose
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !loaded) return;
    const copyLabel =
      lang === 'zh' ? '复制' : lang === 'ja' ? 'コピー' : lang === 'fr' ? 'Copier' : 'Copy';
    const copiedLabel =
      lang === 'zh' ? '已复制 ✓' : lang === 'ja' ? '完了 ✓' : lang === 'fr' ? 'Copié ✓' : 'Copied ✓';

    const pres = Array.from(root.querySelectorAll('pre'));
    const cleanups: (() => void)[] = [];
    for (const pre of pres) {
      if (pre.querySelector('.kui-code-copy-btn')) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kui-code-copy-btn';
      btn.textContent = copyLabel;
      let resetTimer: number | null = null;
      const onClick = (ev: MouseEvent) => {
        ev.stopPropagation();
        const codeEl = pre.querySelector('code');
        const text = (codeEl ? codeEl.textContent : pre.textContent) || '';
        navigator.clipboard?.writeText(text.trim()).catch(() => {});
        sfx.tick(780, 0.022);
        btn.textContent = copiedLabel;
        btn.setAttribute('data-copied', '1');
        if (resetTimer) window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          btn.textContent = copyLabel;
          btn.removeAttribute('data-copied');
        }, 1600);
      };
      btn.addEventListener('click', onClick);
      pre.insertBefore(btn, pre.firstChild);
      cleanups.push(() => {
        if (resetTimer) window.clearTimeout(resetTimer);
        btn.removeEventListener('click', onClick);
        btn.remove();
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [loaded, lang]);

  // Reading progress bar (supports both window scroll on desktop & <main> scroll on mobile shell)
  useEffect(() => {
    const mainEl = document.querySelector('main');
    const updateProgress = () => {
      const useMain = mainEl && mainEl.scrollHeight > mainEl.clientHeight + 20;
      const scrollTop = useMain ? mainEl.scrollTop : window.scrollY;
      const maxScroll = useMain
        ? mainEl.scrollHeight - mainEl.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
      setProgress(pct);

      if (loaded?.toc?.length && proseRef.current) {
        let current = loaded.toc[0].id;
        for (const item of loaded.toc) {
          const el = document.getElementById(item.id);
          if (!el) continue;
          const top = el.getBoundingClientRect().top;
          if (top <= 130) current = item.id;
        }
        setActiveToc(current);
      }
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    mainEl?.addEventListener('scroll', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      mainEl?.removeEventListener('scroll', updateProgress);
    };
  }, [loaded]);

  const currentIdx = allArticles.findIndex((a) => a.id === article.id || a.url === article.url);
  const prevArticle = currentIdx > 0 ? allArticles[currentIdx - 1] : null;
  const nextArticle =
    currentIdx >= 0 && currentIdx < allArticles.length - 1 ? allArticles[currentIdx + 1] : null;

  const navigateArticle = (target: ArticleItem, dir: 1 | -1) => {
    sfx.tick(dir > 0 ? 740 : 620, 0.022);
    setSlideDir(dir);
    onSelectArticle(target);
  };

  // ESC closes lightbox first, otherwise returns to Writing list; Left/Right arrows slide prev/next article
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (zoomImg) setZoomImg(null);
        else onBack();
      } else if (e.key === 'ArrowLeft' && !zoomImg && prevArticle) {
        navigateArticle(prevArticle, -1);
      } else if (e.key === 'ArrowRight' && !zoomImg && nextArticle) {
        navigateArticle(nextArticle, 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomImg, onBack, prevArticle, nextArticle]);

  const displayTitle = loaded?.title || article.title;
  const displaySubtitle = loaded?.subtitle || article.summary || '';
  const displayCategory = loaded?.category || article.category;
  const displayDate = loaded?.date || article.date;

  // Sync browser tab title to the active article while reading, restoring cleanly on exit
  useEffect(() => {
    const prev = document.title;
    if (displayTitle) {
      document.title = `${displayTitle} — KUI LAB`;
    }
    return () => {
      document.title = prev;
    };
  }, [displayTitle]);

  const handleProseClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === 'IMG') {
      const img = target as HTMLImageElement;
      if (img.src) {
        setZoomImg({ src: img.src, alt: img.alt || displayTitle });
      }
    }
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveToc(id);
    }
  };

  return (
    <motion.div
      key={`reader-${article.id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-5xl px-4 pb-36 pt-4 sm:px-8 sm:pb-28 sm:pt-6"
    >
      {/* Top Warm-Gold Hairline Reading Progress Filament */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-12 z-40 h-[2px] bg-transparent"
      >
        <div
          className="h-full bg-gradient-to-r from-[var(--text-2)] via-amber-400 to-amber-300 shadow-[0_0_10px_rgba(245,199,107,0.55)] transition-[width] duration-100 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Top Reader Utility Bar + Compact Article Card Slider */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.tick(560, 0.022);
              onBack();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{copy.back}</span>
          </button>

          {allArticles.length > 1 && currentIdx >= 0 && (
            <div className="font-mono-ui hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[10.5px] text-[var(--text-3)] sm:inline-flex">
              <button
                type="button"
                disabled={!prevArticle}
                onClick={() => prevArticle && navigateArticle(prevArticle, -1)}
                title={copy.prev}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 tabular-nums text-[var(--text-2)]">
                {String(currentIdx + 1).padStart(2, '0')} / {String(allArticles.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                disabled={!nextArticle}
                onClick={() => nextArticle && navigateArticle(nextArticle, 1)}
                title={copy.next}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAskAbout(copy.askPrompt(displayTitle))}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--invert-bg)] px-3 py-1.5 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{copy.askAi}</span>
          </button>

          <a
            href={article.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            <span>{copy.original}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </motion.div>

      {/* Main 2-Column Editorial Layout with Directional Card-Deck Slide & Shared Cover Morph */}
      <AnimatePresence mode="wait" custom={slideDir}>
        <motion.div
          key={article.id}
          custom={slideDir}
          initial={
            slideDir === 0
              ? { opacity: 0.92 }
              : { opacity: 0, x: slideDir * 56, filter: 'blur(3px)' }
          }
          animate={{ opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' }}
          exit={
            slideDir === 0
              ? { opacity: 0 }
              : { opacity: 0, x: slideDir * -42, filter: 'blur(2px)' }
          }
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="lg:grid lg:grid-cols-[minmax(0,1fr)_212px] lg:items-start lg:gap-10"
        >
          <article className="min-w-0">
            {/* Editorial Meta & Headline */}
            <header className="space-y-4">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.04 }}
                className="font-mono-ui flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--text-3)]"
              >
                <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-2)]">
                  {displayCategory}
                </span>
                <span>{displayDate}</span>
                {loaded?.readMinutes ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {copy.readTime(loaded.readMinutes)}
                  </span>
                ) : null}
              </motion.div>

              <motion.h1
                layoutId={slideDir === 0 ? `article-title-${article.id}` : undefined}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="text-2xl font-bold leading-[1.28] tracking-[-0.02em] text-[var(--text)] sm:text-[32px]"
              >
                {displayTitle}
              </motion.h1>

              {displaySubtitle && (
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.08 }}
                  className="border-l-2 border-[var(--border-strong)] pl-3.5 text-sm leading-relaxed text-[var(--text-2)] sm:text-[15px]"
                >
                  {displaySubtitle}
                </motion.p>
              )}

              {/* Full-Bleed Crisp Cover Banner (shared layoutId morphs smoothly from ANY Writing card!) */}
              <motion.div
                layoutId={slideDir === 0 ? `article-cover-${article.id}` : undefined}
                transition={{ type: 'spring', stiffness: 280, damping: 29, mass: 0.85 }}
                className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-lg"
              >
                {!coverLoaded && (
                  <div className="absolute inset-0 z-10">
                    <XiaokuiSketchLoader variant="compact" lang={lang} />
                  </div>
                )}
                <img
                  ref={coverImgRef}
                  src={coverSrc}
                  alt={displayTitle}
                  onLoad={() => setCoverLoaded(true)}
                  onError={() => {
                    if (coverSrc !== DEFAULT_COVER) setCoverSrc(DEFAULT_COVER);
                    else setCoverLoaded(true);
                  }}
                  onClick={() => setZoomImg({ src: coverSrc, alt: displayTitle })}
                  className={`absolute inset-0 h-full w-full cursor-zoom-in object-cover transition-opacity duration-500 ${
                    coverLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </motion.div>
            </header>

          {/* Native Article Body */}
          <div className="mt-8">
            {loading && (
              <XiaokuiSketchLoader
                variant="full"
                lang={lang}
                label={copy.loading}
                className="min-h-[260px]"
              />
            )}

            {!loading && error && (
              <div className="kui-panel flex flex-col items-start gap-3 rounded-2xl p-6">
                <p className="text-sm text-[var(--text-2)]">{copy.error}</p>
                <a
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--invert-bg)] px-4 py-1.5 text-xs font-medium text-[var(--invert-text)]"
                >
                  <span>{copy.original}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            {!loading && loaded && (
              <div
                ref={proseRef}
                onClick={handleProseClick}
                className="kui-prose"
                dangerouslySetInnerHTML={{ __html: loaded.html }}
              />
            )}
          </div>

          {/* Prev / Next Article Navigation */}
          {(prevArticle || nextArticle) && (
            <nav
              aria-label="Article pagination"
              className="mt-12 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-6 sm:grid-cols-2"
            >
              {prevArticle ? (
                <button
                  type="button"
                  onClick={() => navigateArticle(prevArticle, -1)}
                  className="kui-panel kui-panel-interactive group flex cursor-pointer flex-col items-start gap-1 rounded-2xl p-4 text-left"
                >
                  <span className="font-mono-ui inline-flex items-center gap-1 text-[10.5px] text-[var(--text-3)]">
                    <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                    {copy.prev}
                  </span>
                  <span className="line-clamp-1 text-sm font-medium text-[var(--text)]">
                    {prevArticle.title}
                  </span>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextArticle && (
                <button
                  type="button"
                  onClick={() => navigateArticle(nextArticle, 1)}
                  className="kui-panel kui-panel-interactive group flex cursor-pointer flex-col items-end gap-1 rounded-2xl p-4 text-right"
                >
                  <span className="font-mono-ui inline-flex items-center gap-1 text-[10.5px] text-[var(--text-3)]">
                    {copy.next}
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="line-clamp-1 text-sm font-medium text-[var(--text)]">
                    {nextArticle.title}
                  </span>
                </button>
              )}
            </nav>
          )}
        </article>

        {/* Sticky Minimal Desktop TOC */}
        {loaded && loaded.toc.length > 0 && (
          <aside className="sticky top-20 hidden max-h-[calc(100vh-140px)] overflow-y-auto lg:block">
            <div className="font-mono-ui mb-3 text-[10.5px] font-semibold tracking-[0.18em] text-[var(--text-3)]">
              {copy.tocTitle}
            </div>
            <ul className="space-y-1.5 border-l border-[var(--border)] pl-3">
              {loaded.toc.map((item) => {
                const isActive = activeToc === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollToHeading(item.id)}
                      className={`block w-full cursor-pointer text-left text-xs leading-snug transition ${
                        item.level === 3 ? 'pl-2.5 text-[11px]' : ''
                      } ${
                        isActive
                          ? 'font-medium text-[var(--text)]'
                          : 'text-[var(--text-3)] hover:text-[var(--text-2)]'
                      }`}
                    >
                      {item.text}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
        </motion.div>
      </AnimatePresence>

      {/* Click-to-Zoom Image Lightbox */}
      <AnimatePresence>
        {zoomImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomImg(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => setZoomImg(null)}
              aria-label="Close image zoom"
              className="fixed right-4 top-4 cursor-pointer rounded-full border border-white/20 bg-black/50 p-2 text-white transition hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>
            <motion.img
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.18 }}
              src={zoomImg.src}
              alt={zoomImg.alt}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[92vw] rounded-xl border border-white/15 object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
