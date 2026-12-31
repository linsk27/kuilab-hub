import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  ArrowUpRight,
  Briefcase,
  Command,
  Eye,
  Globe,
  Grid2x2,
  LayoutGrid,
  Moon,
  Sparkles,
  Sun,
  Terminal,
  User,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { AmbientBackground, type AmbientMode } from './components/AmbientBackground';
import { CustomContextMenu } from './components/CustomContextMenu';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingDock } from './components/FloatingDock';
import { NeuralPointCloud } from './components/NeuralPointCloud';
import { PersistentMiniGlobe } from './components/PersistentMiniGlobe';
import { PersistentMiniKeyboard } from './components/PersistentMiniKeyboard';
import { ContextCursor } from './components/ui/ContextCursor';
import { DynamicIsland, emitIslandPulse } from './components/ui/DynamicIsland';
import { Magnetic } from './components/ui/Magnetic';
import { ParticleButton } from './components/ui/ParticleButton';
import { SlidingNumber } from './components/ui/SlidingNumber';
import { XiaokuiMascotCompanion } from './components/ui/XiaokuiMascotCompanion';
import { XiaokuiSketchLoader } from './components/ui/XiaokuiSketchLoader';
import { MetallicTitle } from './components/ui/MetallicTitle';
import { LAB_FEATURES } from './config/labFeatures';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { DEFAULT_FLUID_CONFIG, type FluidShaderConfig } from './utils/fluidShader';

const ChatWorkspace = lazy(() =>
  import('./components/ChatWorkspace').then((m) => ({ default: m.ChatWorkspace }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const SitesPage = lazy(() =>
  import('./components/Pages').then((m) => ({ default: m.SitesPage }))
);
const WorkPage = lazy(() =>
  import('./components/Pages').then((m) => ({ default: m.WorkPage }))
);
const LabPage = lazy(() =>
  import('./components/Pages').then((m) => ({ default: m.LabPage }))
);
const AboutPage = lazy(() =>
  import('./components/Pages').then((m) => ({ default: m.AboutPage }))
);

const RouteFallback: React.FC<{ lang: LangCode }> = ({ lang }) => (
  <div className="mx-auto flex min-h-[55vh] max-w-md items-center justify-center px-6">
    <XiaokuiSketchLoader variant="full" lang={lang} className="rounded-2xl bg-transparent" />
  </div>
);
import { FALLBACK_ARTICLES, PROFILE } from './data/knowledge';
import { TRANSLATIONS } from './i18n/translations';
import { useKuiAgent } from './hooks/useKuiAgent';
import { prefetchCoverUrls } from './utils/imageUrl';
import { sfx } from './utils/sfx';
import type {
  AgentAction,
  ArticleItem,
  LangCode,
  PageRoute,
  ThemeMode,
} from './types/kui';

function isValidLang(v: string | null): v is LangCode {
  return v === 'zh' || v === 'en' || v === 'ja' || v === 'fr';
}

const ZH_CC = new Set(['CN', 'HK', 'MO', 'TW']);
const JA_CC = new Set(['JP']);
const FR_CC = new Set([
  'FR', 'BE', 'MC', 'LU', 'SN', 'CI', 'MA', 'TN', 'DZ',
  'BF', 'ML', 'NE', 'TD', 'GA', 'CG', 'CD', 'CM', 'MG',
]);

function mapCountryToLang(countryCode: string): LangCode {
  const cc = countryCode.trim().toUpperCase();
  if (ZH_CC.has(cc)) return 'zh';
  if (JA_CC.has(cc)) return 'ja';
  if (FR_CC.has(cc)) return 'fr';
  if (cc === 'CH' || cc === 'CA') {
    const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : '';
    return nav.startsWith('fr') ? 'fr' : 'en';
  }
  return 'en';
}

function readHashRoute(): PageRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (
    hash === 'sites' ||
    hash === 'projects' ||
    hash === 'writing' ||
    hash === 'lab' ||
    hash === 'about'
  ) {
    return hash;
  }
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() =>
    typeof window !== 'undefined' ? readHashRoute() : 'home'
  );
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem('kui-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [lang, setLang] = useState<LangCode>(() => {
    if (typeof window === 'undefined') return 'zh';
    const manual = window.localStorage.getItem('kui-lang-manual');
    if (isValidLang(manual)) return manual;
    const auto = window.localStorage.getItem('kui-lang-auto');
    if (isValidLang(auto)) return auto;
    return 'zh';
  });
  const detectedCountryRef = useRef<string>(
    typeof window !== 'undefined'
      ? window.localStorage.getItem('kui-lang-geo-country') || ''
      : ''
  );
  const t = TRANSLATIONS[lang];
  const [ambientMode, setAmbientMode] = useState<AmbientMode>('grid');
  const [fluidConfig, setFluidConfig] = useState<FluidShaderConfig>(DEFAULT_FLUID_CONFIG);

  useSmoothScroll(LAB_FEATURES.SMOOTH_SCROLL_PARALLAX);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem('kui-sfx');
    return saved !== '0';
  });
  const [showMeGuide, setShowMeGuide] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.sessionStorage.getItem('kui-me-guided') !== '1';
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<'quick' | 'shell'>('quick');
  const [input, setInput] = useState('');
  const [heroInputFocused, setHeroInputFocused] = useState(false);
  const [articles, setArticles] = useState<ArticleItem[]>(FALLBACK_ARTICLES);
  const [visits, setVisits] = useState<{ pv: number; uv: number; online: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem('kui-visits-cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.pv === 'number' && parsed.pv > 0) {
          return {
            pv: parsed.pv,
            uv: typeof parsed.uv === 'number' ? parsed.uv : 1,
            online: typeof parsed.online === 'number' && parsed.online > 0 ? parsed.online : 1,
          };
        }
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [previewModal, setPreviewModal] = useState<{ title: string; url: string } | null>(
    null
  );
  const spotRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const navTimerRef = useRef<number | null>(null);

  const navigate = useCallback((next: PageRoute) => {
    setRoute(next);
    window.location.hash = next === 'home' ? '#/' : `#/${next}`;
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, []);

  const handleAgentAction = useCallback(
    (action: AgentAction) => {
      if (action.type === 'set_theme') {
        setTheme(action.value);
      } else if (action.type === 'cycle_ambient') {
        setAmbientMode((m) => (m === 'life' ? 'grid' : m === 'grid' ? 'dots' : 'life'));
      } else if (action.type === 'navigate') {
        if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
        const target = action.value;
        const routeLabel =
          target === 'lab'
            ? TRANSLATIONS[lang].dock.play
            : target === 'sites'
              ? TRANSLATIONS[lang].dock.sites
              : target === 'about'
                ? TRANSLATIONS[lang].dock.about
                : target === 'home'
                  ? TRANSLATIONS[lang].dock.home
                  : TRANSLATIONS[lang].dock.work;
        emitIslandPulse(`${TRANSLATIONS[lang].voice.routeToastPrefix} ${routeLabel}`, 'ROUTE');
        navTimerRef.current = window.setTimeout(() => {
          navigate(target);
        }, action.delayMs ?? 1100);
      }
    },
    [lang, navigate]
  );

  const { turns, coreState, ask, resetChat } = useKuiAgent(handleAgentAction, lang);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('kui-theme', theme);
  }, [theme]);

  useEffect(() => {
    sfx.syncEnabled(sfxEnabled);
    try {
      window.localStorage.setItem('kui-sfx', sfxEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sfxEnabled]);

  // Silently unlock audio on the visitor's very first tap/keypress so default-ON sound works immediately
  useEffect(() => {
    const unlockOnce = () => {
      if (sfx.enabled) sfx.unlockAudio();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  useEffect(() => {
    const htmlLang = lang === 'zh' ? 'zh-CN' : lang;
    document.documentElement.lang = htmlLang;
    document.documentElement.setAttribute('translate', 'no');
  }, [lang]);

  // Dynamic browser tab title synced to active route, chat mode, and language
  useEffect(() => {
    const inActiveChat = route === 'home' && turns.length > 0;
    if (inActiveChat) {
      document.title =
        lang === 'zh' || lang === 'ja' ? '小葵 · Chat — KUI LAB' : 'Kui-chan · Chat — KUI LAB';
      return;
    }
    const routeTitles: Record<PageRoute, string> = {
      home: 'KUI LAB — 404_@林达 | AI 个人网站、3D 作品集、技术博客与在线简历',
      writing: `${t.dock.work} · 技术博客与前端/AI实践 — KUI LAB`,
      projects: `${t.dock.work} · GitHub 开源作品集 — KUI LAB`,
      sites: `${t.dock.sites} · 面试刷题与记账工具站群 — KUI LAB`,
      lab: `${t.dock.play} · 3D 与 WebGL 交互实验室 — KUI LAB`,
      about: `${t.dock.about} · 林仕逵在线简历与个人主页 — KUI LAB`,
    };
    const routeDescriptions: Record<PageRoute, string> = {
      home: 'KUI LAB 是 404_@林达（林仕逵 / Linda）的 3D 个人网站、程序员个人主页与全栈作品集：内置 3D AI 助手小葵与在线简历，涵盖 AI 应用开发、RAG 知识库、技术博客、前端/Java 面试刷题与个人记账工具。',
      writing: '技术博客与工程复盘：前端开发、React/Vue3、AI Agent 开发、RAG 知识库与大模型应用实践。',
      projects: 'GitHub 3D 贡献天际线与全栈开源作品集：竞见 AI 调研、面试边注刷题平台、ProofPR 代码审查工具与 Signal Atlas。',
      sites: 'KuiLab 线上工具站群全景体验：GBlog 技术博客、前端/Java 面试刷题与 AI 面试官「面试边注」、个人记账工具「大肥鱼账本」与 Signal Atlas。',
      lab: 'Play WebGL 交互实验室：AI 2048、神经弹球、落沙物理沙盘、ASCII 视觉工坊与 WebGL 流体着色器。',
      about: '关于 404_@林达（林仕逵）：前端与 AI 应用开发工程师在线简历、3D 全息挂牌、手绘访客签名墙与技术栈标签墙。',
    };
    document.title = routeTitles[route] || 'KUI LAB — 404_@林达';
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && routeDescriptions[route]) {
      descMeta.setAttribute('content', routeDescriptions[route]);
    }
  }, [route, lang, turns.length, t.dock]);

  // Auto-detect visitor IP / VPN country on load and adapt default language
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let country = '';
      let detectedLang: LangCode | null = null;

      try {
        const res = await fetch('/api/geo', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.country === 'string' && data.country) {
            country = data.country.toUpperCase();
          }
          if (isValidLang(data?.lang)) detectedLang = data.lang;
        }
      } catch {
        // ignore and fall back to browser-side lookup
      }

      // Fallback to direct browser IP lookup only when server geo lookup returned no country
      if (!country) {
        try {
          const ctrl = new AbortController();
          const timer = window.setTimeout(() => ctrl.abort(), 2200);
          const r = await fetch('https://api.country.is/', {
            cache: 'no-store',
            signal: ctrl.signal,
          });
          window.clearTimeout(timer);
          if (r.ok) {
            const d = await r.json();
            if (typeof d?.country === 'string' && /^[A-Z]{2}$/i.test(d.country)) {
              country = d.country.toUpperCase();
              detectedLang = mapCountryToLang(country);
            }
          }
        } catch {
          // keep server-detected result if browser-side lookup is blocked
        }
      }

      if (cancelled || !detectedLang) return;
      if (country) {
        detectedCountryRef.current = country;
        window.localStorage.setItem('kui-lang-geo-country', country);
      }

      const manualLang = window.localStorage.getItem('kui-lang-manual');

      // Always honor the visitor's explicit language choice — never let VPN/IP flips overwrite it!
      if (isValidLang(manualLang)) {
        return;
      }

      window.localStorage.setItem('kui-lang-auto', detectedLang);
      setLang((prev) => {
        if (prev !== detectedLang) {
          emitIslandPulse(
            TRANSLATIONS[detectedLang!].islandSwitched,
            country ? `IP · ${country}` : 'GEO'
          );
        }
        return detectedLang!;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleManualLangChange = useCallback((next: LangCode) => {
    setLang(next);
    try {
      window.localStorage.setItem('kui-lang-manual', next);
      if (detectedCountryRef.current) {
        window.localStorage.setItem('kui-lang-manual-country', detectedCountryRef.current);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readHashRoute());
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    let spotRaf = 0;
    let mx = -999;
    let my = -999;
    const onMove = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (!spotRaf) {
        spotRaf = window.requestAnimationFrame(() => {
          spotRaf = 0;
          if (spotRef.current) {
            spotRef.current.style.transform = `translate3d(${mx - 240}px, ${my - 240}px, 0)`;
          }
        });
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove);
      if (spotRaf) window.cancelAnimationFrame(spotRaf);
    };
  }, []);

  useEffect(() => {
    // Warm top fallback covers immediately during idle time, then warm live GBlog covers once fetched
    prefetchCoverUrls(FALLBACK_ARTICLES.map((a) => a.cover || ''), 4);
    fetch('/api/gblog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.articles?.length) {
          setArticles(data.articles);
          prefetchCoverUrls(
            data.articles.map((a: ArticleItem) => a.cover || ''),
            6
          );
        }
      })
      .catch(() => {});
  }, []);

  // Live persistent site visit counter + 25s active-tab online presence heartbeat
  useEffect(() => {
    let cancelled = false;
    let alreadyCounted = false;
    let sid = '';
    try {
      alreadyCounted = window.sessionStorage.getItem('kui-visit-counted') === '1';
      sid = window.sessionStorage.getItem('kui-tab-sid') || '';
      if (!sid) {
        sid = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        window.sessionStorage.setItem('kui-tab-sid', sid);
      }
    } catch {
      sid = Math.random().toString(36).slice(2, 10);
    }

    const syncVisits = (mode: 'count' | 'heartbeat') => {
      const url =
        mode === 'count'
          ? `/api/visits?sid=${encodeURIComponent(sid)}`
          : `/api/visits?hb=1&sid=${encodeURIComponent(sid)}`;
      fetch(url, {
        method: mode === 'count' ? 'POST' : 'GET',
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (cancelled || !d?.ok || typeof d.pv !== 'number') return;
          const next = {
            pv: d.pv,
            uv: typeof d.uv === 'number' ? d.uv : 1,
            online: typeof d.online === 'number' && d.online > 0 ? d.online : 1,
          };
          setVisits(next);
          try {
            window.sessionStorage.setItem('kui-visit-counted', '1');
            window.sessionStorage.setItem('kui-visits-cache', JSON.stringify(next));
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    };

    syncVisits(alreadyCounted ? 'heartbeat' : 'count');

    const intervalId = window.setInterval(() => {
      if (!document.hidden) syncVisits('heartbeat');
    }, 25_000);

    const onVis = () => {
      if (!document.hidden) syncVisits('heartbeat');
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const handleOpenPalette = useCallback(() => {
    setPaletteMode('quick');
    setPaletteOpen(true);
  }, []);
  const handleOpenShell = useCallback(() => {
    setPaletteMode('shell');
    setPaletteOpen(true);
  }, []);
  const handleToggleTheme = useCallback(
    (origin?: { clientX?: number; clientY?: number }) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      sfx.foleyThemeRipple(next === 'dark');
      emitIslandPulse(
        next === 'dark' ? t.header.themeDarkToast : t.header.themeLightToast,
        'THEME'
      );

      const docWithVT = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (
        LAB_FEATURES.THEME_RIPPLE &&
        typeof docWithVT.startViewTransition === 'function' &&
        !prefersReduced
      ) {
        const x =
          typeof origin?.clientX === 'number' && origin.clientX > 0
            ? origin.clientX
            : window.innerWidth - 36;
        const y =
          typeof origin?.clientY === 'number' && origin.clientY > 0 ? origin.clientY : 24;
        const maxR = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );

        const transition = docWithVT.startViewTransition(() => {
          flushSync(() => {
            document.documentElement.setAttribute('data-theme', next);
            setTheme(next);
          });
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${maxR}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 540,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {});
        return;
      }

      setTheme(next);
    },
    [theme, t.header.themeDarkToast, t.header.themeLightToast]
  );

  // Geek Shell Easter Egg: 6-second Zero-G Anti-Gravity Drift (`gravity` command)
  const [zeroG, setZeroG] = useState(false);
  const zeroGTimerRef = useRef<number | null>(null);
  useEffect(() => {
    const onGravity = () => {
      if (zeroGTimerRef.current) window.clearTimeout(zeroGTimerRef.current);
      sfx.foleyGravity(true);
      setZeroG(true);
      emitIslandPulse('ZERO-G FIELD · ACTIVE', 'EASTER');
      zeroGTimerRef.current = window.setTimeout(() => {
        sfx.foleyGravity(false);
        setZeroG(false);
      }, 6000);
    };
    window.addEventListener('kui:gravity', onGravity);
    return () => {
      window.removeEventListener('kui:gravity', onGravity);
      if (zeroGTimerRef.current) window.clearTimeout(zeroGTimerRef.current);
    };
  }, []);
  const handleCycleAmbient = useCallback(() => {
    sfx.tick(660, 0.028);
    setAmbientMode((m) => {
      const next: AmbientMode =
        m === 'grid'
          ? 'life'
          : m === 'life'
            ? 'dots'
            : m === 'dots' && LAB_FEATURES.FLUID_SHADER_LAB
              ? 'fluid'
              : 'grid';
      emitIslandPulse(`${t.header.bgToastPrefix} · ${next.toUpperCase()}`, 'BG');
      return next;
    });
  }, [t.header.bgToastPrefix]);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      sfx.setEnabled(next);
      emitIslandPulse(next ? t.header.sfxOnToast : t.header.sfxOffToast, 'SFX');
      return next;
    });
  }, [t.header.sfxOffToast, t.header.sfxOnToast]);

  const dismissMeGuide = useCallback(() => {
    setShowMeGuide(false);
    try {
      window.sessionStorage.setItem('kui-me-guided', '1');
    } catch {
      // ignore
    }
  }, []);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    dismissMeGuide();
    const q = input.trim();
    setInput('');
    ask(q);
  };

  const handleAskFromAnywhere = (prompt: string) => {
    navigate('home');
    ask(prompt);
  };

  const inChat = route === 'home' && turns.length > 0;

  return (
    <div
      className={`kui-mobile-shell relative text-[var(--text)] md:min-h-screen ${
        ambientMode === 'dots' ? 'bg-dot-matrix' : 'bg-[var(--bg)]'
      } ${zeroG ? 'kui-zero-g' : ''}`}
    >
      {/* Living Site-Wide Interactive Background (auto-paused on Play/Sites to preserve frame budget) */}
      <AmbientBackground
        mode={ambientMode}
        theme={theme}
        paused={route === 'lab' || route === 'sites'}
        fluidConfig={fluidConfig}
      />

      {/* Smart Context Cursor Pill */}
      {LAB_FEATURES.CONTEXT_CURSOR && <ContextCursor enabled />}

      {/* Clean Subtle Cursor Spotlight (no heavy backdrop-blur collision) */}
      <div
        ref={spotRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-0 h-[480px] w-[480px] rounded-full"
        style={{
          transform: 'translate3d(-999px, -999px, 0)',
          background:
            theme === 'dark'
              ? 'radial-gradient(circle, rgba(255,255,255,0.04) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(0,0,0,0.028) 0%, transparent 70%)',
        }}
      />

      {/* Minimal Top Brand + True-Center Dynamic Island + Compact Utilities + Soft Edge-Fade Veil */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-[var(--border)] bg-[var(--bg)]/82 backdrop-blur-xl">
        <div className="relative mx-auto flex h-12 max-w-6xl items-center justify-between px-3.5 sm:px-8">
          <div className="relative z-10 flex items-center justify-start gap-2.5">
            <button
              type="button"
              onClick={() => {
                resetChat();
                navigate('home');
              }}
              className="font-mono-ui cursor-pointer whitespace-nowrap text-[11px] font-medium tracking-[0.16em] text-[var(--text)] sm:text-xs sm:tracking-[0.22em]"
            >
              KUI LAB
            </button>
            {visits && (
              <button
                type="button"
                onClick={() => {
                  sfx.tick(720, 0.02);
                  const toast =
                    lang === 'zh'
                      ? `在线 ${visits.online} · 浏览 ${visits.pv.toLocaleString()} · 访客 ${visits.uv.toLocaleString()}`
                      : lang === 'ja'
                        ? `現在 ${visits.online} 人 · 閲覧 ${visits.pv.toLocaleString()} · 訪問者 ${visits.uv.toLocaleString()}`
                        : lang === 'fr'
                          ? `${visits.online} en ligne · ${visits.pv.toLocaleString()} vues · ${visits.uv.toLocaleString()} visiteurs`
                          : `${visits.online} online · ${visits.pv.toLocaleString()} views · ${visits.uv.toLocaleString()} visitors`;
                  emitIslandPulse(toast, 'LIVE');
                }}
                title={
                  lang === 'zh'
                    ? `正在访问 ${visits.online} · 总浏览 ${visits.pv.toLocaleString()} · 独立访客 ${visits.uv.toLocaleString()}`
                    : lang === 'ja'
                      ? `現在閲覧中 ${visits.online} · 総閲覧数 ${visits.pv.toLocaleString()} · 訪問者 ${visits.uv.toLocaleString()}`
                      : lang === 'fr'
                        ? `En ligne : ${visits.online} · ${visits.pv.toLocaleString()} vues · ${visits.uv.toLocaleString()} visiteurs`
                        : `${visits.online} online now · ${visits.pv.toLocaleString()} views · ${visits.uv.toLocaleString()} visitors`
                }
                className="font-mono-ui hidden cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/70 px-2.5 py-0.5 text-[10px] tabular-nums text-[var(--text-3)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] active:scale-95 sm:inline-flex"
              >
                <span className="inline-flex items-center gap-1 text-[var(--text-2)]">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  </span>
                  <SlidingNumber value={visits.online} />
                </span>
                <span className="h-2.5 w-px bg-[var(--border-strong)] opacity-60" aria-hidden="true" />
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-2.5 w-2.5 opacity-75" />
                  <SlidingNumber value={visits.pv.toLocaleString()} />
                </span>
              </button>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-2 z-50 flex justify-center">
            <DynamicIsland
              coreState={coreState}
              theme={theme}
              lang={lang}
              ambientMode={ambientMode}
              visits={visits}
              sfxEnabled={sfxEnabled}
              onEnableSfx={() => setSfxEnabled(true)}
              onCycleAmbient={handleCycleAmbient}
              onToggleTheme={handleToggleTheme}
              onOpenShell={handleOpenShell}
              onNavigate={navigate}
            />
          </div>

          <div className="font-mono-ui relative z-10 flex items-center justify-end gap-1.5 text-[11px] text-[var(--text-3)] sm:gap-2">
            <button
              type="button"
              onClick={handleCycleAmbient}
              title={t.header.bgTitle}
              className="hidden h-7 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[10.5px] uppercase text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] sm:inline-flex"
            >
              {ambientMode === 'grid' ? (
                <LayoutGrid className="h-3 w-3" />
              ) : ambientMode === 'life' ? (
                <Grid2x2 className="h-3 w-3" />
              ) : ambientMode === 'fluid' ? (
                <Waves className="h-3 w-3" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              <span>{ambientMode}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleSfx}
              title={sfxEnabled ? t.header.sfxOnTitle : t.header.sfxOffTitle}
              aria-label={sfxEnabled ? t.header.sfxOnTitle : t.header.sfxOffTitle}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition ${
                sfxEnabled
                  ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)]'
                  : 'border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {sfxEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleOpenPalette}
              title={t.header.cmdTitle}
              className="hidden h-7 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[11px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] sm:inline-flex"
            >
              <Command className="h-3 w-3" />
              <span>K</span>
            </button>
            <button
              type="button"
              onClick={(e) => handleToggleTheme(e)}
              title={theme === 'dark' ? t.header.toLightTitle : t.header.toDarkTitle}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] active:scale-95"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        {/* Cinematic soft gradient fade veil below header so scrolling prose glides smoothly beneath Dynamic Island */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-full h-6"
          style={{
            background:
              'linear-gradient(to bottom, color-mix(in srgb, var(--bg) 76%, transparent) 0%, transparent 100%)',
          }}
        />
      </header>

      {/* Multi-Page Stage */}
      <main
        ref={mainRef}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain md:overflow-visible"
      >
        <ErrorBoundary resetKey={`${route}-${inChat}`}>
          <Suspense fallback={<RouteFallback lang={lang} />}>
            <AnimatePresence mode="wait">
          {route === 'home' && !inChat && (
            <motion.section
              key="home-hero"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="mx-auto flex min-h-[calc(100dvh-112px)] max-w-5xl flex-col-reverse items-center justify-center gap-5 px-4 pb-28 pt-5 sm:gap-8 sm:px-8 lg:flex-row lg:justify-between lg:gap-10 lg:pb-16 lg:pt-8"
            >
              {/* Left: Editorial Wordmark + Sculpted Command Bar + 3 Minimal Inline Pills */}
              <div className="w-full max-w-[460px]">
                <motion.div
                  initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                  className="font-mono-ui flex items-center gap-2.5 text-[11px] tracking-[0.18em] text-[var(--text-3)]"
                >
                  <span>{PROFILE.handle}</span>
                  <span className="h-px w-6 bg-[var(--border-strong)]" aria-hidden="true" />
                  <span>{t.heroRole}</span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.44, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-1.5 sm:mt-2.5"
                >
                  <MetallicTitle text="KUI LAB" theme={theme} />
                </motion.div>

                {/* Sculpted Architectural Command Bar with Perched Flagship Xiaokui & Border Beam */}
                <motion.div
                  initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.42, delay: 0.11, ease: [0.22, 1, 0.36, 1] }}
                  className="relative mt-6 sm:mt-8"
                >
                  {LAB_FEATURES.XIAOKUI_MASCOT && (
                    <XiaokuiMascotCompanion
                      lang={lang}
                      theme={theme}
                      isTyping={input.trim().length > 0}
                      isFocused={heroInputFocused}
                      typingPulse={input.length}
                      onQuickChat={(prompt) => {
                        dismissMeGuide();
                        ask(prompt);
                      }}
                    />
                  )}
                  <form
                    onSubmit={handleHeroSubmit}
                    className="kui-border-beam group relative flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] py-1.5 pl-4 pr-1.5 shadow-sm transition-all focus-within:border-[var(--text)] focus-within:shadow-md"
                  >
                    <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--text-3)] transition-colors group-focus-within:text-[var(--text)]" />
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onFocus={() => setHeroInputFocused(true)}
                      onBlur={() => setHeroInputFocused(false)}
                      placeholder={t.askPlaceholder}
                      className="w-full bg-transparent py-2 text-[16px] text-[var(--text)] placeholder:text-[var(--text-3)] focus:outline-none sm:text-sm"
                    />
                    <ParticleButton
                      type="submit"
                      disabled={!input.trim()}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--invert-bg)] text-[var(--invert-text)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-25"
                      aria-label="Send prompt"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </ParticleButton>
                  </form>
                </motion.div>

                {/* 3 Whisper-Clean Magnetic Inline Pills */}
                <motion.div
                  initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.4, delay: 0.17, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-4 flex flex-wrap items-center gap-2"
                >
                  {[
                    { key: 'me', label: t.meLabel, sub: t.meSub, prompt: t.mePrompt, icon: User },
                    { key: 'projects', label: t.projectsLabel, sub: '', prompt: t.projectsPrompt, icon: Briefcase },
                    { key: 'sites', label: t.sitesLabel, sub: '', prompt: t.sitesPrompt, icon: Globe },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isMe = item.key === 'me';
                    const highlightMe = isMe && showMeGuide;
                    return (
                      <Magnetic key={item.key} strength={0.22}>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.tick(720, 0.03);
                            dismissMeGuide();
                            ask(item.prompt);
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all active:scale-[0.97] ${
                            highlightMe
                              ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)] ring-2 ring-[var(--text)]/15 ring-offset-2 ring-offset-[var(--bg)]'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{item.label}</span>
                          {item.sub && (
                            <span className="font-mono-ui text-[10px] opacity-70">
                              · {item.sub}
                            </span>
                          )}
                          {highlightMe && (
                            <span className="relative ml-0.5 flex h-1.5 w-1.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--invert-text)] opacity-75" />
                              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--invert-text)]" />
                            </span>
                          )}
                        </button>
                      </Magnetic>
                    );
                  })}
                </motion.div>

                {/* Borderless Editorial Hairline Whisper Cue (no chunky floating pill) */}
                {showMeGuide && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, delay: 0.16 }}
                    onClick={() => {
                      sfx.tick(720, 0.03);
                      dismissMeGuide();
                      ask(t.mePrompt);
                    }}
                    className="font-mono-ui group mt-2.5 flex cursor-pointer items-center gap-2 pl-3 text-[11px] tracking-wide text-[var(--text-3)] transition-colors hover:text-[var(--text)]"
                  >
                    <span
                      aria-hidden="true"
                      className="h-3 w-2.5 -translate-y-1 rounded-bl-[4px] border-b border-l border-[var(--border-strong)] transition-colors group-hover:border-[var(--text)]"
                    />
                    <span>{t.meGuide}</span>
                  </motion.button>
                )}
              </div>

              {/* Right: Frameless 4-Form 3D Morphing Point Cloud (Anime Avatar ↔ Sphere ↔ Torus ↔ Tensor) */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96, filter: 'blur(6px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.52, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="shrink-0"
                data-cursor="MORPH"
              >
                <NeuralPointCloud theme={theme} coreState={coreState} size={400} />
              </motion.div>
            </motion.section>
          )}

          {inChat && (
            <ChatWorkspace
              turns={turns}
              articles={articles}
              lang={lang}
              theme={theme}
              speakingTurnId={null}
              onAsk={ask}
              onReset={resetChat}
              onNavigate={navigate}
              onPreviewUrl={(title, url) => setPreviewModal({ title, url })}
              enableReadAloud={false}
              onSpeakTurn={() => {}}
              onStopSpeaking={() => {}}
            />
          )}

          {route === 'sites' && <SitesPage lang={lang} />}
          {(route === 'projects' || route === 'writing') && (
            <WorkPage
              initialTab={route === 'projects' ? 'github' : 'writing'}
              articles={articles}
              lang={lang}
              onPreviewUrl={(title, url) => setPreviewModal({ title, url })}
              onAskAbout={handleAskFromAnywhere}
            />
          )}
          {route === 'lab' && (
            <LabPage
              theme={theme}
              lang={lang}
              fluidConfig={fluidConfig}
              isFluidBackdrop={ambientMode === 'fluid'}
              onChangeFluidConfig={setFluidConfig}
              onToggleFluidBackdrop={(enable) => {
                setAmbientMode(enable ? 'fluid' : 'grid');
                emitIslandPulse(enable ? 'BG · FLUID GL' : 'BG · GRID', 'BG');
              }}
            />
          )}
          {route === 'about' && (
            <AboutPage
              lang={lang}
              onAskResume={() => {
                dismissMeGuide();
                handleAskFromAnywhere(t.mePrompt);
              }}
              onNavigate={navigate}
            />
          )}
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Persistent Bottom-Left 3D Mechanical Keyboard Feedback Widget (auto-tucks on content pages/chat at mid viewports) */}
      <PersistentMiniKeyboard
        lang={lang}
        inChat={inChat || route === 'writing' || route === 'projects' || route === 'about'}
        inSites={route === 'sites'}
      />

      {/* Persistent Bottom-Right 3D Globe Language & Timezone Switcher (hidden on mobile during active chat to keep reply prose & send bar unobstructed) */}
      <PersistentMiniGlobe
        theme={theme}
        lang={lang}
        hideOnMobile={inChat}
        onChangeLang={handleManualLangChange}
      />

      {/* Signature Floating Bottom Glassmorphic Dock */}
      <FloatingDock route={route} lang={lang} onNavigate={navigate} />

      {/* Global Custom Monochrome Right-Click Context Menu */}
      <CustomContextMenu
        theme={theme}
        lang={lang}
        ambientMode={ambientMode}
        onAskMe={() => {
          dismissMeGuide();
          handleAskFromAnywhere(t.mePrompt);
        }}
        onOpenShell={handleOpenShell}
        onCycleAmbient={handleCycleAmbient}
        onToggleTheme={handleToggleTheme}
        onNavigate={navigate}
      />

      {/* Global ⌘K Command Palette + Embedded UNIX Shell (lazy-loaded on first open) */}
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            initialMode={paletteMode}
            lang={lang}
            onClose={() => setPaletteOpen(false)}
            onAsk={handleAskFromAnywhere}
            onNavigate={navigate}
            onToggleTheme={handleToggleTheme}
            onCycleAmbient={handleCycleAmbient}
          />
        </Suspense>
      )}

      {/* Inline Preview Modal */}
      <AnimatePresence>
        {previewModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-md sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] shadow-2xl sm:h-[84vh]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-solid)] px-4 py-2.5">
                <span className="truncate text-sm font-medium text-[var(--text)]">
                  {previewModal.title}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={previewModal.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                  >
                    {t.header.openOriginal}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewModal(null)}
                    className="cursor-pointer rounded-lg p-1 text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <iframe
                src={previewModal.url}
                title={previewModal.title}
                className={`flex-1 border-0 ${
                  previewModal.url.toLowerCase().endsWith('.pdf') ? 'bg-white' : 'bg-[var(--bg)]'
                }`}
                allow="clipboard-write; fullscreen"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
