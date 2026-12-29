/**
 * 3-Layer Personal Knowledge Base Retriever:
 *   Layer 1: Static compiled KB (shared/kb-index.json — KuiLab specs, resume, Hugo blog corpus)
 *   Layer 2: Live GBlog RSS feed (https://linsk27.github.io/index.xml, 15m TTL)
 *   Layer 3: Live GitHub Telemetry & Repos (https://api.github.com/users/linsk27, 15m TTL)
 *
 * Gracefully degrades to static KB whenever offline or rate-limited.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KB_PATH = path.join(__dirname, 'kb-index.json');
const RSS_URL = 'https://linsk27.github.io/index.xml';
const GITHUB_USER = 'linsk27';
const LIVE_TTL_MS = 15 * 60 * 1000; // 15 minutes

let staticChunksCache = null;
let liveCache = {
  rssChunks: [],
  githubChunks: [],
  fetchedAt: 0,
  inFlight: null,
};

function loadStaticChunks() {
  if (staticChunksCache) return staticChunksCache;
  const candidates = [KB_PATH, path.join(process.cwd(), 'shared', 'kb-index.json')];
  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.chunks) && parsed.chunks.length > 0) {
        staticChunksCache = parsed.chunks;
        return staticChunksCache;
      }
    } catch {
      // try next path
    }
  }
  staticChunksCache = [];
  return staticChunksCache;
}

function decodeXml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchLiveRssChunks() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const resp = await fetch(RSS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/xml, text/xml' },
    });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const xml = await resp.text();
    const out = [];
    const regex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = regex.exec(xml)) !== null && out.length < 12) {
      const block = match[1];
      const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
      const link = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1]);
      const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1]);
      const desc = decodeXml((block.match(/<description>([\s\S]*?)<\/description>/) || [])[1]);
      if (!title || !link) continue;
      let date = '';
      if (pubDate) {
        const d = new Date(pubDate);
        if (!Number.isNaN(d.getTime())) date = d.toISOString().slice(0, 10);
      }
      out.push({
        id: `rss-live-${out.length}-${link.replace(/[^a-zA-Z0-9]/g, '').slice(-16)}`,
        kind: 'rss-live',
        title,
        date,
        tags: ['GBlog', '最新文章', 'RSS', '博客'],
        url: link,
        content: `GBlog 最新 RSS 文章（${date || '近期'}）：《${title}》。${desc.slice(0, 280)}`,
      });
    }
    return out;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchLiveGithubChunks() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'kui-core-kb',
  };
  try {
    const [userResp, reposResp] = await Promise.all([
      fetch(`https://api.github.com/users/${GITHUB_USER}`, { headers, signal: controller.signal }),
      fetch(
        `https://api.github.com/users/${GITHUB_USER}/repos?per_page=15&sort=updated`,
        { headers, signal: controller.signal }
      ),
    ]);
    clearTimeout(timer);
    if (!userResp.ok || !reposResp.ok) return [];
    const user = await userResp.json();
    const repos = await reposResp.json();
    if (!Array.isArray(repos)) return [];

    const nonFork = repos.filter((r) => !r.fork);
    const totalStars = nonFork.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);
    const langCounts = {};
    for (const r of nonFork) {
      if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
    }
    const topLangs = Object.entries(langCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, cnt]) => `${name}(${cnt})`)
      .join('、');

    const recentList = nonFork
      .slice(0, 8)
      .map(
        (r) =>
          `${r.name}[${r.language || 'Other'}, ★${r.stargazers_count || 0}, 更新于 ${(r.pushed_at || '').slice(0, 10)}]${r.description ? `：${r.description}` : ''}`
      )
      .join('；');

    const chunks = [
      {
        id: 'github-live-overview',
        kind: 'github-live',
        title: `GitHub @${GITHUB_USER} 实时仓库与更新概览`,
        date: new Date().toISOString().slice(0, 10),
        tags: ['GitHub', 'linsk27', '开源', '仓库', '最近更新', '热力图', '语言统计'],
        url: `https://github.com/${GITHUB_USER}`,
        content:
          `GitHub @${GITHUB_USER} 实时数据：公开仓库 ${user.public_repos ?? nonFork.length} 个，Followers ${user.followers ?? 0}，累计 Stars ${totalStars}，常用语言：${topLangs || 'TypeScript/Vue/Python'}。` +
          `近期活跃仓库：${recentList}`,
      },
    ];

    for (const r of nonFork.slice(0, 8)) {
      chunks.push({
        id: `github-repo-${r.name.toLowerCase()}`,
        kind: 'github-live',
        title: `GitHub 仓库：${r.name}`,
        date: (r.pushed_at || '').slice(0, 10),
        tags: ['GitHub', r.name, r.language || 'Code', ...(Array.isArray(r.topics) ? r.topics : [])],
        url: r.html_url || `https://github.com/${GITHUB_USER}/${r.name}`,
        content: `GitHub 公开仓库 ${r.name}（主语言 ${r.language || '多栈'}，★${r.stargazers_count || 0}，最近推送 ${(r.pushed_at || '').slice(0, 10)}）。简介：${r.description || '无额外描述'}。地址：${r.html_url}`,
      });
    }

    return chunks;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function ensureLiveCache() {
  const now = Date.now();
  if (now - liveCache.fetchedAt < LIVE_TTL_MS && liveCache.fetchedAt > 0) {
    return;
  }
  if (!liveCache.inFlight) {
    liveCache.inFlight = Promise.all([fetchLiveRssChunks(), fetchLiveGithubChunks()])
      .then(([rss, gh]) => {
        if (rss.length > 0) liveCache.rssChunks = rss;
        if (gh.length > 0) liveCache.githubChunks = gh;
        liveCache.fetchedAt = Date.now();
      })
      .catch(() => {
        liveCache.fetchedAt = Date.now();
      })
      .finally(() => {
        liveCache.inFlight = null;
      });
  }

  // Wait at most 2.2s on cold start so user never waits long for external APIs
  await Promise.race([
    liveCache.inFlight,
    new Promise((r) => setTimeout(r, 2200)),
  ]);
}

function extractTerms(text) {
  const lower = String(text || '').toLowerCase();
  const terms = new Set();

  const latin = lower.match(/[a-z0-9][a-z0-9._-]{1,}/g) || [];
  for (const w of latin) terms.add(w);

  const zhRuns = lower.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const run of zhRuns) {
    if (run.length <= 4) terms.add(run);
    for (let i = 0; i < run.length - 1; i++) {
      terms.add(run.slice(i, i + 2));
    }
  }
  return Array.from(terms);
}

/**
 * Retrieves top-K grounded chunks across Static KB + Live GBlog RSS + Live GitHub repos.
 */
export async function retrieveKnowledge(prompt, topK = 5, options = {}) {
  const fast = Boolean(options?.fast);
  if (fast) {
    // Non-blocking background warm-up so voice turns get <1ms static KB retrieval
    ensureLiveCache().catch(() => {});
  } else {
    await ensureLiveCache();
  }

  const staticChunks = loadStaticChunks();
  // Merge and deduplicate live RSS titles against static chunks (live RSS wins for recency)
  const liveTitles = new Set(liveCache.rssChunks.map((c) => c.title.toLowerCase()));
  const merged = [
    ...liveCache.rssChunks,
    ...liveCache.githubChunks,
    ...staticChunks.filter((c) => !liveTitles.has(String(c.title || '').toLowerCase())),
  ];

  const stats = {
    staticCount: staticChunks.length,
    rssCount: liveCache.rssChunks.length,
    githubCount: liveCache.githubChunks.length,
    lastSyncedAt: liveCache.fetchedAt ? new Date(liveCache.fetchedAt).toISOString() : null,
  };

  if (merged.length === 0) return { chunks: [], stats };

  const q = String(prompt || '').toLowerCase();
  const terms = extractTerms(prompt);
  const asksLatest = /(最新|最近|近期|新文章|刚更新|动态|github|仓库|star|开源)/.test(q);

  const scored = merged.map((chunk) => {
    const titleLower = String(chunk.title || '').toLowerCase();
    const tagsLower = Array.isArray(chunk.tags) ? chunk.tags.join(' ').toLowerCase() : '';
    const contentLower = String(chunk.content || '').toLowerCase();

    let score = 0;

    if (Array.isArray(chunk.tags)) {
      for (const tag of chunk.tags) {
        const tl = String(tag).toLowerCase();
        if (tl.length >= 2 && q.includes(tl)) score += 14;
      }
    }

    for (const term of terms) {
      if (titleLower.includes(term)) score += term.length >= 3 ? 8 : 5;
      if (tagsLower.includes(term)) score += 5;
      if (contentLower.includes(term)) score += 2.2;
    }

    if (chunk.id === 'profile-resume') score += 3.5;
    if (
      chunk.id === 'kuilab-architecture' &&
      /(网站|主站|点阵|背景|键盘|原理|架构|怎么实现|kuilab|2048|弹球|落沙|名片)/.test(q)
    ) {
      score += 18;
    }
    if (asksLatest && (chunk.kind === 'rss-live' || chunk.kind === 'github-live')) {
      score += 7.5;
    }
    if (chunk.id === 'github-live-overview' && /(github|开源|仓库|提交|代码|热力图|star)/.test(q)) {
      score += 16;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const picked = [];
  const seen = new Set();

  const profileChunk = staticChunks.find((c) => c.id === 'profile-resume');
  if (profileChunk) {
    picked.push(profileChunk);
    seen.add(profileChunk.id);
  }

  for (const item of scored) {
    if (picked.length >= topK) break;
    if (seen.has(item.chunk.id)) continue;
    if (item.score <= 1.2 && picked.length >= 3) break;
    picked.push(item.chunk);
    seen.add(item.chunk.id);
  }

  return { chunks: picked, stats };
}
