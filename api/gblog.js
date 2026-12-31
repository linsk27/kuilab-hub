import { FALLBACK_ARTICLES } from '../shared/knowledge.js';

const GBLOG_ORIGIN = 'https://gblog.kuilab.cn';
const ALLOWED_ARTICLE_HOSTS = new Set(['gblog.kuilab.cn', 'linsk27.github.io']);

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

function toAbsoluteUrl(raw, base = GBLOG_ORIGIN) {
  const s = String(raw || '').trim();
  if (!s || s.startsWith('#') || s.startsWith('mailto:') || s.startsWith('data:')) return s;
  try {
    return new URL(s, base).href;
  } catch {
    return s;
  }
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
    const url = toAbsoluteUrl(href, GBLOG_ORIGIN);
    const id =
      href.replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || `post-${items.length}`;

    items.push({
      id,
      date,
      category,
      title,
      summary,
      cover: rawImg ? toAbsoluteUrl(rawImg, GBLOG_ORIGIN) : '',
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

function sanitizeAndNormalizeArticleHtml(rawSectionHtml, articleUrl) {
  let html = String(rawSectionHtml || '');

  // 1. Strip dangerous tags completely
  html = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(object|embed|form|input|textarea|select|button)[\s\S]*?(<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // 2. Simplify Hugo Chroma line-numbered tables into clean <pre><code> blocks (removes line-number column)
  html = html.replace(
    /<div[^>]*class=(?:"[^"]*highlight[^"]*"|highlight)[^>]*>[\s\S]*?<table[^>]*lntable[^>]*>[\s\S]*?<td[^>]*lntd[^>]*>[\s\S]*?<\/td>\s*<td[^>]*lntd[^>]*>([\s\S]*?)<\/td>[\s\S]*?<\/table>[\s\S]*?<\/div>\s*<\/div>/gi,
    (_m, codeCell) => {
      const langMatch = codeCell.match(/data-lang=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
      const lang = langMatch ? langMatch[1] || langMatch[2] || langMatch[3] || '' : '';
      const plainCode = codeCell
        .replace(/<span[^>]*class=(?:"[^"]*cl[^"]*"|cl)[^>]*>/gi, '')
        .replace(/<\/?pre[^>]*>/gi, '')
        .replace(/<\/?code[^>]*>/gi, '')
        .replace(/<\/?span[^>]*>/gi, '')
        .trimEnd();
      const langAttr = lang ? ` data-lang="${lang}"` : '';
      return `<pre class="kui-code-block"${langAttr}><code>${plainCode}</code></pre>`;
    }
  );

function toProxiedImageUrl(absUrl) {
  if (!absUrl) return '';
  try {
    const u = new URL(absUrl);
    if (ALLOWED_ARTICLE_HOSTS.has(u.hostname.toLowerCase())) {
      return `/api/img?u=${encodeURIComponent(u.href)}`;
    }
  } catch {
    // ignore
  }
  return absUrl;
}

  // 3. Resolve relative img src & srcset, route through same-origin edge-cached image proxy
  html = html.replace(/<img([^>]+)>/gi, (_m, attrs) => {
    const srcMatch = attrs.match(/\bsrc=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const altMatch = attrs.match(/\balt=(?:"([^"]*)"|'([^']*)'|([^\s>]*))/i);
    const rawSrc = srcMatch ? srcMatch[1] || srcMatch[2] || srcMatch[3] || '' : '';
    const alt = altMatch ? altMatch[1] || altMatch[2] || altMatch[3] || '' : '';
    if (!rawSrc) return '';
    const absSrc = toAbsoluteUrl(rawSrc, articleUrl);
    if (/^javascript:/i.test(absSrc)) return '';
    const fastSrc = toProxiedImageUrl(absSrc);
    const safeAlt = alt.replace(/"/g, '&quot;');
    return `<img src="${fastSrc}" alt="${safeAlt}" loading="lazy" decoding="async" />`;
  });

  // 4. Resolve relative anchor hrefs & open external links in new tab safely
  html = html.replace(/<a([^>]+)>/gi, (_m, attrs) => {
    const hrefMatch = attrs.match(/\bhref=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const rawHref = hrefMatch ? hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || '' : '';
    if (!rawHref || /^javascript:/i.test(rawHref)) return '<a>';
    if (rawHref.startsWith('#')) {
      return `<a href="${rawHref}">`;
    }
    const absHref = toAbsoluteUrl(rawHref, articleUrl);
    const classMatch = attrs.match(/\bclass=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const cls = classMatch ? classMatch[1] || classMatch[2] || classMatch[3] || '' : '';
    const clsAttr = cls ? ` class="${cls.replace(/"/g, '')}"` : '';
    return `<a href="${absHref}" target="_blank" rel="noreferrer"${clsAttr}>`;
  });

  // 5. Extract clean TOC from h2 / h3 headings & assign deterministic ids
  const toc = [];
  let headingIdx = 0;
  html = html.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi, (_m, tag, attrs, inner) => {
    const level = tag.toLowerCase() === 'h2' ? 2 : 3;
    const text = decodeHtml(inner);
    if (!text) return '';
    const idMatch = attrs.match(/\bid=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const rawId = idMatch ? idMatch[1] || idMatch[2] || idMatch[3] || '' : '';
    const id = rawId || `sec-${++headingIdx}`;
    toc.push({ id, text, level });
    return `<${tag} id="${id.replace(/"/g, '')}">${inner}</${tag}>`;
  });

  // Estimate reading time from plain text length (Chinese ~380 chars/min)
  const plainText = decodeHtml(html);
  const readMinutes = Math.max(1, Math.round(plainText.length / 380));

  return { html, toc, readMinutes };
}

function parseSingleArticle(pageHtml, articleUrl) {
  const title = decodeHtml(
    (pageHtml.match(/<h2[^>]*class=(?:"[^"]*article-title[^"]*"|article-title)[^>]*>([\s\S]*?)<\/h2>/i) ||
      pageHtml.match(/<h1[^>]*class=(?:"[^"]*article-title[^"]*"|article-title)[^>]*>([\s\S]*?)<\/h1>/i) ||
      pageHtml.match(/<title>([\s\S]*?)<\/title>/i) ||
      [])[1]
  );
  const subtitle = decodeHtml(
    (pageHtml.match(/<h3[^>]*class=(?:"[^"]*article-subtitle[^"]*"|article-subtitle)[^>]*>([\s\S]*?)<\/h3>/i) || [])[1]
  );
  const category =
    decodeHtml(
      (pageHtml.match(/<header[^>]*class=(?:"[^"]*article-category[^"]*"|article-category)[^>]*>([\s\S]*?)<\/header>/i) || [])[1]
    ) || 'GBlog';
  const date = decodeHtml((pageHtml.match(/<time[^>]*>([\s\S]*?)<\/time>/i) || [])[1]) || '2026';

  const imgMatch = pageHtml.match(
    /<div[^>]*article-image[^>]*>[\s\S]*?<img[^>]+src=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
  );
  const rawImg = imgMatch ? imgMatch[1] || imgMatch[2] || imgMatch[3] || '' : '';
  const cover = rawImg ? toAbsoluteUrl(rawImg, articleUrl) : '';

  const contentMatch = pageHtml.match(
    /<section[^>]*class=(?:"[^"]*article-content[^"]*"|article-content)[^>]*>([\s\S]*?)<\/section>/i
  );
  if (!contentMatch || !contentMatch[1]) return null;

  const { html, toc, readMinutes } = sanitizeAndNormalizeArticleHtml(contentMatch[1], articleUrl);
  return {
    title,
    subtitle,
    category,
    date,
    cover,
    url: articleUrl,
    readMinutes,
    toc,
    html,
  };
}

async function fetchTextWithTimeout(url, accept, timeoutMs = 5000) {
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

export async function handleGblogRequest(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  // Single-article native reader mode: GET /api/gblog?url=https://gblog.kuilab.cn/...
  let articleUrlParam = '';
  try {
    const parsedReqUrl = new URL(req?.url || '/', 'http://localhost');
    articleUrlParam = (parsedReqUrl.searchParams.get('url') || '').trim();
  } catch {
    articleUrlParam = '';
  }

  if (articleUrlParam) {
    let targetUrl;
    try {
      targetUrl = new URL(articleUrlParam);
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Invalid article URL' }));
      return;
    }

    if (
      (targetUrl.protocol !== 'https:' && targetUrl.protocol !== 'http:') ||
      !ALLOWED_ARTICLE_HOSTS.has(targetUrl.hostname.toLowerCase())
    ) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Unsupported article host' }));
      return;
    }

    const normalizedUrl = targetUrl.href.replace(/^https?:\/\/linsk27\.github\.io/i, GBLOG_ORIGIN);
    const pageHtml = await fetchTextWithTimeout(normalizedUrl, 'text/html', 6000);
    if (!pageHtml) {
      res.statusCode = 502;
      res.end(JSON.stringify({ error: 'Failed to load article source' }));
      return;
    }

    const article = parseSingleArticle(pageHtml, normalizedUrl);
    if (!article) {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Article content not found' }));
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, article }));
    return;
  }

  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');

  // List mode: fetch GBlog pages 1 & 2 in parallel to get real cover images, categories, and subtitles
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
