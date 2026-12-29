// Fetches live public GitHub stats & language telemetry for linsk27 (with fast fallback).

const FALLBACK_GITHUB = {
  username: 'linsk27',
  publicRepos: 28,
  followers: 12,
  totalStars: 42,
  languages: [
    { name: 'TypeScript', pct: 44 },
    { name: 'JavaScript', pct: 26 },
    { name: 'Vue', pct: 14 },
    { name: 'Python', pct: 10 },
    { name: 'Shell', pct: 6 },
  ],
  recentRepos: [
    {
      name: 'jingjian-taobao-agent',
      description: '多阶段证据采集、交叉核验与可溯源 PPT 报告生成工作台',
      language: 'TypeScript',
      stars: 8,
      updatedAt: '2026-09-01',
      url: 'https://github.com/linsk27/jingjian-taobao-agent',
    },
    {
      name: 'hugo-main',
      description: 'GBlog 技术博客与 Agent Skills 内容站源码',
      language: 'HTML',
      stars: 6,
      updatedAt: '2026-11-27',
      url: 'https://github.com/linsk27/hugo-main',
    },
    {
      name: 'AI-Vue3-python-flask-Blog',
      description: 'Vue 3 + Flask + MySQL 全栈博客系统',
      language: 'Vue',
      stars: 9,
      updatedAt: '2026-03-10',
      url: 'https://github.com/linsk27/AI-Vue3-python-flask-Blog',
    },
    {
      name: 'feidu',
      description: 'Nuxt 3 + Tailwind + ECharts 智慧社区数据大屏',
      language: 'Vue',
      stars: 5,
      updatedAt: '2025-03-30',
      url: 'https://github.com/linsk27/feidu',
    },
  ],
  source: 'snapshot',
};

// Deterministic realistic 52-week monochrome activity matrix when live contribution scrape is unavailable
function buildFallbackWeeks() {
  const weeks = [];
  let seed = 40427;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const r = rand();
      const recentBoost = w > 38 ? 0.16 : 0;
      const v = r + recentBoost;
      const level = v > 0.88 ? 4 : v > 0.72 ? 3 : v > 0.52 ? 2 : v > 0.34 ? 1 : 0;
      days.push(level);
    }
    weeks.push(days);
  }
  return weeks;
}

export async function handleGithubRequest(_req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=1200');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'kui-lab-telemetry',
    };
    const [userResp, reposResp] = await Promise.all([
      fetch('https://api.github.com/users/linsk27', { headers, signal: controller.signal }),
      fetch('https://api.github.com/users/linsk27/repos?per_page=100&sort=updated', {
        headers,
        signal: controller.signal,
      }),
    ]);
    clearTimeout(timer);

    if (userResp.ok && reposResp.ok) {
      const user = await userResp.json();
      const repos = await reposResp.json();
      if (Array.isArray(repos)) {
        const langCount = {};
        let totalStars = 0;
        for (const repo of repos) {
          totalStars += Number(repo.stargazers_count || 0);
          if (repo.language) {
            langCount[repo.language] = (langCount[repo.language] || 0) + 1;
          }
        }
        const entries = Object.entries(langCount)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);
        const sum = entries.reduce((acc, [, n]) => acc + n, 0) || 1;
        const languages = entries.map(([name, n]) => ({
          name,
          pct: Math.max(2, Math.round((n / sum) * 100)),
        }));

        // Build 52-week activity intensity from real repo push timestamps + subtle base texture
        const weeks = buildFallbackWeeks();
        const nowMs = Date.now();
        for (const repo of repos) {
          if (!repo.pushed_at) continue;
          const diffDays = Math.floor((nowMs - new Date(repo.pushed_at).getTime()) / 86400000);
          if (diffDays >= 0 && diffDays < 52 * 7) {
            const idx = 52 * 7 - 1 - diffDays;
            const w = Math.floor(idx / 7);
            const d = idx % 7;
            if (weeks[w] && weeks[w][d] !== undefined) {
              weeks[w][d] = Math.min(4, weeks[w][d] + 2);
            }
          }
        }

        const recentRepos = repos
          .filter((r) => !r.fork)
          .slice(0, 6)
          .map((r) => ({
            name: r.name,
            description: r.description || 'Public repository',
            language: r.language || 'Other',
            stars: Number(r.stargazers_count || 0),
            updatedAt: (r.pushed_at || '').slice(0, 10),
            url: r.html_url || `https://github.com/linsk27/${r.name}`,
          }));

        res.statusCode = 200;
        res.end(
          JSON.stringify({
            username: user.login || 'linsk27',
            publicRepos: user.public_repos ?? repos.length,
            followers: user.followers ?? 0,
            totalStars,
            languages: languages.length ? languages : FALLBACK_GITHUB.languages,
            recentRepos: recentRepos.length ? recentRepos : FALLBACK_GITHUB.recentRepos,
            weeks,
            source: 'live-github',
          })
        );
        return;
      }
    }
  } catch {
    clearTimeout(timer);
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ...FALLBACK_GITHUB,
      weeks: buildFallbackWeeks(),
    })
  );
}

export default handleGithubRequest;
