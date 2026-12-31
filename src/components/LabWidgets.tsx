import React, { Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Disc3, Gem, Grid2x2, Mountain, Pause, Play } from 'lucide-react';
import { LAB_FEATURES } from '../config/labFeatures';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../types/kui';
import { sfx } from '../utils/sfx';
import { SlidingNumber } from './ui/SlidingNumber';
import type { SkylineVisualMode } from './lab/GithubSkyline3D';

const GithubSkyline3D = lazy(() =>
  import('./lab/GithubSkyline3D').then((m) => ({ default: m.GithubSkyline3D }))
);

/* ------------------------------------------------------------------
 * 1. Monochrome GitHub Contribution Heatmap & Language Telemetry
 *    (inspired by chanhdai.com + RepoFolio)
 * ------------------------------------------------------------------ */

interface GithubRepoItem {
  name: string;
  description: string;
  language: string;
  stars: number;
  updatedAt: string;
  url: string;
}

interface GithubTelemetryData {
  username: string;
  publicRepos: number;
  followers: number;
  totalStars: number;
  languages: { name: string; pct: number }[];
  recentRepos?: GithubRepoItem[];
  weeks: number[][];
  source: string;
}

const HEATMAP_OPACITY = [0.07, 0.22, 0.44, 0.7, 0.96];
const LANG_OPACITY = [0.92, 0.68, 0.46, 0.3, 0.18];

export const GithubTelemetryWidget: React.FC<{ showRepos?: boolean; lang?: LangCode }> = ({
  showRepos = false,
  lang = 'zh',
}) => {
  const t = TRANSLATIONS[lang].workTabs;
  const [data, setData] = useState<GithubTelemetryData | null>(null);
  const [chartMode, setChartMode] = useState<SkylineVisualMode | '2d'>(
    LAB_FEATURES.GITHUB_SKYLINE_3D ? 'topo' : '2d'
  );

  useEffect(() => {
    let active = true;
    fetch('/api/github')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return (
      <div className="kui-panel rounded-2xl p-5">
        <span className="font-mono-ui ai-shimmer text-xs">{t.syncingGithub}</span>
      </div>
    );
  }

  return (
    <div className="kui-panel rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono-ui text-xs font-semibold tracking-wider text-[var(--text)]">
            @{data.username}
          </span>
          <span className="font-mono-ui inline-flex items-center gap-1 text-[11px] text-[var(--text-3)]">
            <SlidingNumber value={data.publicRepos} /> repos · ★ <SlidingNumber value={data.totalStars} />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {LAB_FEATURES.GITHUB_SKYLINE_3D && (
            <div className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)]/80 p-0.5">
              {(
                [
                  {
                    id: 'topo',
                    label:
                      lang === 'zh'
                        ? '山脉'
                        : lang === 'ja'
                          ? '山脈'
                          : lang === 'fr'
                            ? 'Relief'
                            : 'Topo',
                    Icon: Mountain,
                  },
                  {
                    id: 'prism',
                    label:
                      lang === 'zh'
                        ? '光波'
                        : lang === 'ja'
                          ? '光波'
                          : lang === 'fr'
                            ? 'Prisme'
                            : 'Prism',
                    Icon: Gem,
                  },
                  { id: '2d', label: '2D', Icon: Grid2x2 },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    sfx.tick(id === '2d' ? 660 : 750, 0.02);
                    setChartMode(id);
                  }}
                  className={`font-mono-ui inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] transition ${
                    chartMode === id
                      ? 'bg-[var(--invert-bg)] text-[var(--invert-text)]'
                      : 'text-[var(--text-3)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-2.5 w-2.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          <a
            href={`https://github.com/${data.username}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono-ui inline-flex items-center gap-1 text-[11px] text-[var(--text-2)] hover:text-[var(--text)]"
          >
            GitHub
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* 3 Switchable 3D Art Modes (Topo Terrain / Floating Diorama Island / Hex-Glass Prism) OR 2D Grid */}
      {chartMode !== '2d' && LAB_FEATURES.GITHUB_SKYLINE_3D ? (
        <Suspense
          fallback={
            <div className="flex h-[246px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 sm:h-[272px]">
              <span className="font-mono-ui ai-shimmer text-xs">LOADING 3D STAGE…</span>
            </div>
          }
        >
          <GithubSkyline3D
            weeks={data.weeks}
            username={data.username}
            mode={chartMode}
            lang={lang}
          />
        </Suspense>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="grid w-full grid-flow-col grid-rows-7 gap-[3px]">
            {data.weeks.map((week, wIdx) =>
              week.map((lvl, dIdx) => (
                <span
                  key={`${wIdx}-${dIdx}`}
                  className="block aspect-square w-full min-w-[9px] rounded-[2px] bg-[var(--text)] transition-transform hover:scale-125"
                  style={{ opacity: HEATMAP_OPACITY[lvl] ?? 0.08 }}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Monochrome Segmented Language Telemetry Bar */}
      <div className="mt-4">
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-solid)]">
          {data.languages.map((lang, idx) => (
            <div
              key={lang.name}
              style={{
                width: `${lang.pct}%`,
                opacity: LANG_OPACITY[idx] ?? 0.16,
              }}
              className="h-full bg-[var(--text)]"
            />
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
          {data.languages.map((lang, idx) => (
            <span
              key={lang.name}
              className="font-mono-ui inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)]"
            >
              <span
                className="h-2 w-2 rounded-full bg-[var(--text)]"
                style={{ opacity: LANG_OPACITY[idx] ?? 0.16 }}
              />
              {lang.name} {lang.pct}%
            </span>
          ))}
        </div>
      </div>

      {showRepos && data.recentRepos && data.recentRepos.length > 0 && (
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="font-mono-ui mb-3 flex items-center justify-between text-[10.5px] text-[var(--text-3)]">
            <span>{t.recentRepos}</span>
            <span>{data.source === 'live-github' ? t.liveSync : t.snapshot}</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {data.recentRepos.map((repo) => (
              <a
                key={repo.name}
                href={repo.url}
                target="_blank"
                rel="noreferrer"
                className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 transition hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ui truncate text-xs font-semibold text-[var(--text)]">
                      {repo.name}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-3)] transition group-hover:text-[var(--text)]" />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-2)]">
                    {repo.description}
                  </p>
                </div>
                <div className="font-mono-ui mt-3 flex items-center justify-between text-[10px] text-[var(--text-3)]">
                  <span>{repo.language}</span>
                  <span>
                    ★ {repo.stars} · {repo.updatedAt}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------
 * 2. Monochrome Interactive Vinyl Shelf (inspired by mmx-dev)
 *    Click any sleeve to slide out & spin with real Web Audio Lo-Fi chords
 * ------------------------------------------------------------------ */

const VINYLS = [
  { id: 'v1', year: '01', title: 'Midnight Loop', artist: 'Ambient Rhodes · 72 BPM' },
  { id: 'v2', year: '02', title: 'Aruarian Drift', artist: 'Warm Lo-Fi · 78 BPM' },
  { id: 'v3', year: '03', title: 'Signal Static', artist: 'Mono Synth · 68 BPM' },
  { id: 'v4', year: '04', title: 'Paper & Rain', artist: 'Soft Chords · 70 BPM' },
];

export const VinylShelfWidget: React.FC = () => {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    return () => {
      sfx.stopVinyl();
    };
  }, []);

  const togglePlay = (idx: number) => {
    if (idx === selected && playing) {
      sfx.stopVinyl();
      setPlaying(false);
    } else {
      setSelected(idx);
      setPlaying(true);
      sfx.startVinyl(idx);
    }
  };

  const current = VINYLS[selected];

  return (
    <div className="kui-panel rounded-2xl p-5">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        {/* Clean Monochrome Sleeves + Peeking Spinning Disc */}
        <div className="flex flex-wrap items-center gap-2.5">
          {VINYLS.map((v, idx) => {
            const active = idx === selected;
            return (
              <motion.button
                key={v.id}
                type="button"
                onClick={() => togglePlay(idx)}
                whileHover={{ y: -4 }}
                animate={{
                  y: active ? -4 : 0,
                  zIndex: active ? 20 : 10 - idx,
                }}
                transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                className={`relative flex h-24 w-24 cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition-shadow ${
                  active
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-text)] shadow-lg'
                    : 'border-[var(--border-strong)] bg-[var(--surface-solid)] text-[var(--text)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-ui text-[9.5px] opacity-60">{v.year}</span>
                  {active && (
                    <Disc3
                      className={`h-4 w-4 ${playing ? 'animate-spin' : ''}`}
                      style={playing ? { animationDuration: '4.5s' } : undefined}
                    />
                  )}
                </div>
                <span className="text-[11px] font-semibold leading-tight">{v.title}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Active Track Info & Control */}
        <div className="flex flex-1 items-center justify-between gap-4 sm:pl-6">
          <div>
            <div className="font-mono-ui text-[10.5px] text-[var(--text-3)]">
              {playing ? 'NOW SPINNING' : 'VINYL SHELF'}
            </div>
            <div className="mt-1 text-base font-semibold text-[var(--text)]">
              {current.title}
            </div>
            <div className="font-mono-ui mt-0.5 text-[11px] text-[var(--text-2)]">
              {current.artist}
            </div>
          </div>

          <button
            type="button"
            onClick={() => togglePlay(selected)}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--invert-bg)] text-[var(--invert-text)] transition hover:opacity-90"
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------
 * 3. Monochrome Expandable Spine Bookshelf (inspired by mmx-dev)
 * ------------------------------------------------------------------ */

const BOOKS = [
  {
    id: 'b1',
    spine: 'Grid Systems',
    title: 'Grid Systems in Graphic Design',
    author: 'Josef Müller-Brockmann',
    note: '秩序、留白与网格比例的底层规则。',
  },
  {
    id: 'b2',
    spine: 'AI Engineering',
    title: 'AI Engineering',
    author: 'Chip Huyen',
    note: '把评估、护栏和可回退工程放进真实 AI 生产链路。',
  },
  {
    id: 'b3',
    spine: 'DDIA',
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    note: '可靠存储、一致性与状态演化的常备参考。',
  },
  {
    id: 'b4',
    spine: 'Refactoring UI',
    title: 'Refactoring UI',
    author: 'Adam Wathan & Steve Schoger',
    note: '层次靠对比与间距，不靠堆装饰。',
  },
  {
    id: 'b5',
    spine: '浏览器工作原理',
    title: '浏览器工作原理与实践',
    author: '李兵',
    note: '渲染管线、合成层与性能边界。',
  },
];

export const BookshelfWidget: React.FC = () => {
  const [openId, setOpenId] = useState(BOOKS[1].id);

  return (
    <div className="kui-panel rounded-2xl p-5">
      <div className="flex h-44 gap-2 overflow-x-auto">
        {BOOKS.map((book) => {
          const open = book.id === openId;
          return (
            <motion.button
              key={book.id}
              layout
              type="button"
              onClick={() => {
                sfx.tick(580);
                setOpenId(book.id);
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className={`flex cursor-pointer overflow-hidden rounded-xl border text-left transition-colors ${
                open
                  ? 'min-w-[220px] flex-1 flex-col justify-between border-[var(--invert-bg)] bg-[var(--invert-bg)] p-4 text-[var(--invert-text)]'
                  : 'w-11 shrink-0 items-center justify-center border-[var(--border)] bg-[var(--surface-solid)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              {open ? (
                <>
                  <div>
                    <div className="font-mono-ui text-[10px] opacity-65">{book.author}</div>
                    <div className="mt-1 text-sm font-semibold leading-snug">{book.title}</div>
                  </div>
                  <p className="text-xs leading-relaxed opacity-80">{book.note}</p>
                </>
              ) : (
                <span
                  className="font-mono-ui text-[11px] font-medium tracking-wider"
                  style={{ writingMode: 'vertical-rl' }}
                >
                  {book.spine}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
