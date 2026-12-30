import { FALLBACK_ARTICLES } from '../shared/knowledge.js';

const GBLOG_ORIGIN = 'https://gblog.kuilab.cn';

function decodeHtml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function toAbsoluteUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `${GBLOG_ORIGIN}${s.startsWith('/') ? s : `/${s}`}`;
}

function parseBlogPageHtml(html) {
  const items = [];
  const matches = html.matchAll(/<article[\s\S]*?<\/article>/gi);
  for (const m of matches) {
    const b = m[0];
    const hrefMatch = b.match(
      /<h2[^>]*class=(?:"[^"]*article-title[^"]*"|article-title)[^>]*>\s*<a[^>]+href=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
    );
    const href = hrefMatch ? hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || '' : '';

    const imgMatch = b.match(
      /<div[^>]*article-image[^>]*>[\s\S]*?<img[^>]+src=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
    );
    const rawImg = imgMatch ? imgMatch[1] || imgMatch[2] || imgMatch[3] || '' : '';

    const title = decodeHtml(
      (b.match(/<h2[^>]*class=(?:"[^"]*article-title[^"]*"|article-title)[^>]*>([\s\S]*?)<\/h2>/i) || [])[1]
    );
    const summary = decodeHtml(
      (b.match(/<h3[^>]*class=(?:"[^"]*article-subtitle[^"]*"|article-subtitle)[^>]*>([\s\S]*?)<\/h3>/i) || [])[1]
    );
    const category =
      decodeHtml(
        (b.match(/<header[^>]*class=(?:"[^"]*article-category[^"]*"|article-category)[^>]*>([\s\S]*?)<\/header>/i) || [])[1]
      ) || 'GBlog';
    const date = decodeHtml((b.match(/<time[^>]*>([\s\S]*?)<\/time>/i) || [])[1]) || '2026';

    if (!title || !href) continue;
    const url = toAbsoluteUrl(href);
    const id =
      href.replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || `post-${items.length}`;

    items.push({
      id,
      date,
      category,
      title,
      summary,
      cover: rawImg ? toAbsoluteUrl(rawImg) : '',
      url,
    });
  }
  return items;
}

function parseRssItems(xml) {
  const items = [];
  const regex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = regex.exec(xml)) !== null && items.length < 12) {
    const block = match[1];
    const title = decodeHtml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
    const link = decodeHtml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1]);
    const pubDate = decodeHtml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1]);
    const desc = decodeHtml((block.match(/<description>([\s\S]*?)<\/description>/) || [])[1]);
    if (!title || !link) continue;
    let date = '';
    if (pubDate) {
      const d = new Date(pubDate);
      if (!Number.isNaN(d.getTime())) {
        date = d.toISOString().slice(0, 10);
      }
    }
    const normalizedUrl = link.replace(/^https?:\/\/linsk27\.github\.io/i, GBLOG_ORIGIN);
    items.push({
      id: normalizedUrl.replace(/https?:\/\/[^/]+/, '').replace(/\W+/g, '-') || `post-${items.length}`,
      date: date || '2026',
      category: 'GBlog',
      title,
      summary: desc.slice(0, 120),
      cover: '',
      url: normalizedUrl,
    });
  }
  return items;
}

async function fetchTextWithTimeout(url, accept, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: accept },
    });
    clearTimeout(timer);
    return resp.ok ? await resp.text() : '';
  } catch {
    clearTimeout(timer);
    return '';
  }
}

export async function handleGblogRequest(_req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');

  // Primary: fetch GBlog pages 1 & 2 in parallel to get real cover images, categories, and subtitles
  const [page1Html, page2Html] = await Promise.all([
    fetchTextWithTimeout(`${GBLOG_ORIGIN}/`, 'text/html', 4500),
    fetchTextWithTimeout(`${GBLOG_ORIGIN}/page/2/`, 'text/html', 4500),
  ]);

  const seen = new Set();
  const enriched = [];
  for (const item of [...parseBlogPageHtml(page1Html), ...parseBlogPageHtml(page2Html)]) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    enriched.push(item);
    if (enriched.length >= 12) break;
  }

  if (enriched.length > 0) {
    res.statusCode = 200;
    res.end(JSON.stringify({ source: 'live-gblog', articles: enriched }));
    return;
  }

  // Fallback 1: live RSS XML
  const rssXml = await fetchTextWithTimeout(`${GBLOG_ORIGIN}/index.xml`, 'application/xml, text/xml', 4000);
  if (rssXml) {
    const parsed = parseRssItems(rssXml);
    if (parsed.length > 0) {
      res.statusCode = 200;
      res.end(JSON.stringify({ source: 'live-rss', articles: parsed }));
      return;
    }
  }

  // Fallback 2: local snapshot with covers
  res.statusCode = 200;
  res.end(JSON.stringify({ source: 'snapshot', articles: FALLBACK_ARTICLES }));
}

export default handleGblogRequest;
