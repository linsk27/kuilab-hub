import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  ArrowUpRight,
  Briefcase,
  Command,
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
const PersistentVoiceOrb = lazy(() =>
  import('./components/PersistentVoiceOrb').then((m) => ({ default: m.PersistentVoiceOrb }))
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
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import { sfx } from './utils/sfx';
import type {
  AgentAction,
  ArticleItem,
  CoreState,
  LangCode,
  PageRoute,
  ThemeMode,
  VoiceMood,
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

// Feature flags: hide voice orb & AI reply TTS read-aloud until domestic server backend is deployed
const ENABLE_VOICE_ORB = false;
const ENABLE_VOICE_TTS = false;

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
  const [previewModal, setPreviewModal] = useState<{ title: string; url: string } | null>(
    null
  );
  const spotRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const voiceHistoryRef = useRef<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceStreamPhase, setVoiceStreamPhase] = useState<'idle' | 'synthesizing' | 'speaking'>('idle');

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

  const handleSpeakTurn = useCallback(
    (turnId: string, text: string, mood: VoiceMood = 'cheerful') => {
      if (!ENABLE_VOICE_TTS) return;
      sfx.unlockAudio();
      sfx.speakText(text, lang, mood, (isSpk) => {
        setSpeakingTurnId(isSpk ? turnId : null);
      });
    },
    [lang]
  );

  const handleStopSpeaking = useCallback(() => {
    voiceAbortRef.current?.abort();
    sfx.stopSpeaking();
    setSpeakingTurnId(null);
    setVoiceStreamPhase('idle');
    setVoiceBusy(false);
  }, []);

  // Dedicated voice-only AI turn: NEVER switches to ChatWorkspace & ZERO popup tip bubbles!
  const askVoiceDirect = useCallback(
    async (spokenText: string) => {
      const prompt = spokenText.trim();
      if (!prompt) return;

      voiceAbortRef.current?.abort();
      const controller = new AbortController();
      voiceAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 14_000);
      setVoiceBusy(true);

      let replyText = '';
      let sentenceBuf = '';
      let replyMood: VoiceMood = 'cheerful';
      const voiceSessionId = sfx.beginSpeakStream((phase) => {
        setVoiceStreamPhase(phase);
      });

      const flushCompleteSentences = (force = false) => {
        const re = /[^！？。!?～~]+[！？。!?～~]+/gu;
        let match;
        let consumed = 0;
        while ((match = re.exec(sentenceBuf)) !== null) {
          const piece = match[0].trim();
          if (piece.length >= 4) {
            sfx.enqueueSpeakSentence(voiceSessionId, piece, lang, replyMood);
            consumed = match.index + match[0].length;
          }
        }
        if (consumed > 0) {
          sentenceBuf = sentenceBuf.slice(consumed);
        }
        if (force && sentenceBuf.trim()) {
          sfx.enqueueSpeakSentence(voiceSessionId, sentenceBuf.trim(), lang, replyMood);
          sentenceBuf = '';
        }
      };

      try {
        const resp = await fetch('/api/agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            history: voiceHistoryRef.current.slice(-6),
            lang,
            voiceMode: true,
          }),
          signal: controller.signal,
        });
        if (!resp.ok || !resp.body) throw new Error(`HTTP ${resp.status}`);

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const validRoutes: PageRoute[] = ['home', 'sites', 'projects', 'writing', 'lab', 'about'];
        const validMoods: VoiceMood[] = ['cheerful', 'excited', 'cozy', 'playful', 'shy'];

        const handlePacket = (eventName: string, rawData: string) => {
          let data: Record<string, unknown>;
          try {
            data = JSON.parse(rawData);
          } catch {
            return;
          }
          if (eventName === 'mood' && validMoods.includes(data.mood as VoiceMood)) {
            replyMood = data.mood as VoiceMood;
          } else if (eventName === 'token' && typeof data.delta === 'string') {
            replyText += data.delta;
            sentenceBuf += data.delta;
            flushCompleteSentences(false);
          } else if (eventName === 'action') {
            if (data.type === 'set_theme' && (data.value === 'light' || data.value === 'dark')) {
              handleAgentAction({ type: 'set_theme', value: data.value });
            } else if (
              data.type === 'navigate' &&
              validRoutes.includes(data.value as PageRoute)
            ) {
              handleAgentAction({
                type: 'navigate',
                value: data.value as PageRoute,
                delayMs: typeof data.delayMs === 'number' ? data.delayMs : 700,
              });
            } else if (data.type === 'cycle_ambient') {
              handleAgentAction({ type: 'cycle_ambient' });
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const packets = buffer.split('\n\n');
          buffer = packets.pop() || '';
          for (const packet of packets) {
            let eventName = 'message';
            const lines: string[] = [];
            for (const line of packet.split('\n')) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) lines.push(line.slice(5).trim());
            }
            if (lines.length > 0) handlePacket(eventName, lines.join('\n'));
          }
        }

        flushCompleteSentences(true);
        sfx.endSpeakStream(voiceSessionId);
        const cleanReply = replyText.trim();
        if (cleanReply) {
          voiceHistoryRef.current = [
            ...voiceHistoryRef.current.slice(-4),
            { role: 'user', content: prompt },
            { role: 'assistant', content: cleanReply },
          ];
        }
      } catch (err) {
        sfx.endSpeakStream(voiceSessionId);
        if ((err as Error)?.name !== 'AbortError') {
          emitIslandPulse(lang === 'zh' ? '回复超时，再试一次吧' : 'Reply timeout', 'VOICE');
        }
      } finally {
        window.clearTimeout(timeoutId);
        setVoiceBusy(false);
      }
    },
    [lang, handleAgentAction]
  );

  const { turns, coreState, ask, resetChat } = useKuiAgent(handleAgentAction, lang);

  const { listening, transcribing, micLevelRef, toggleListening, cancelAllVoice } =
    useVoiceAssistant(
      lang,
      (spokenText) => {
        askVoiceDirect(spokenText);
      },
      ENABLE_VOICE_ORB
    );

  const effectiveCoreState: CoreState = listening
    ? 'listening'
    : voiceStreamPhase === 'speaking' || Boolean(speakingTurnId)
      ? 'speaking'
      : transcribing || voiceBusy || voiceStreamPhase === 'synthesizing'
        ? 'thinking'
        : coreState;

  useEffect(() => {
    return () => {
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
      voiceAbortRef.current?.abort();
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
    document.documentElement.lang = lang;
  }, [lang]);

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
      const manualCountry = window.localStorage.getItem('kui-lang-manual-country') || '';

      // Respect user's manual override while on the same IP country;
      // if visitor switched VPN to a new country (or never manually overrode), auto-adapt!
      if (isValidLang(manualLang) && country && manualCountry === country) {
        return;
      }

      if (manualCountry && country && manualCountry !== country) {
        window.localStorage.removeItem('kui-lang-manual');
        window.localStorage.removeItem('kui-lang-manual-country');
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
    fetch('/api/gblog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.articles?.length) setArticles(data.articles);
      })
      .catch(() => {});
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

      {/* Minimal Top Brand + True-Center Dynamic Island + Compact Utilities */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="relative mx-auto flex h-12 max-w-6xl items-center justify-between px-3.5 sm:px-8">
          <div className="relative z-10 flex justify-start">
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
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-2 z-50 flex justify-center">
            <DynamicIsland
              coreState={effectiveCoreState}
              theme={theme}
              lang={lang}
              ambientMode={ambientMode}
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
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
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
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.38, delay: 0.17, ease: [0.22, 1, 0.36, 1] }}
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
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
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
              <div className="shrink-0" data-cursor="MORPH">
                <NeuralPointCloud theme={theme} coreState={effectiveCoreState} size={400} />
              </div>
            </motion.section>
          )}

          {inChat && (
            <ChatWorkspace
              turns={turns}
              articles={articles}
              lang={lang}
              theme={theme}
              speakingTurnId={speakingTurnId}
              onAsk={ask}
              onReset={() => {
                handleStopSpeaking();
                resetChat();
              }}
              onNavigate={navigate}
              onPreviewUrl={(title, url) => setPreviewModal({ title, url })}
              enableReadAloud={ENABLE_VOICE_TTS}
              onSpeakTurn={handleSpeakTurn}
              onStopSpeaking={handleStopSpeaking}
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

      {/* Persistent Floating Audio-Reactive Voice Assistant Orb (temporarily hidden until domestic server is ready) */}
      {ENABLE_VOICE_ORB && (
        <Suspense fallback={null}>
          <PersistentVoiceOrb
            theme={theme}
            lang={lang}
            coreState={effectiveCoreState}
            micLevelRef={micLevelRef}
            inChat={inChat}
            onToggleMic={() => {
              if (voiceBusy || voiceStreamPhase !== 'idle') {
                handleStopSpeaking();
                cancelAllVoice();
                return;
              }
              toggleListening();
            }}
            onStopSpeaking={handleStopSpeaking}
          />
        </Suspense>
      )}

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
