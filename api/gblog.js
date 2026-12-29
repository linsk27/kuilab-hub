import { FALLBACK_ARTICLES } from '../shared/knowledge.js';

function decodeXml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(xml) {
  const items = [];
  const regex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = regex.exec(xml)) !== null && items.length < 10) {
    const block = match[1];
    const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
    const link = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1]);
    const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1]);
    if (!title || !link) continue;
    let date = '';
    if (pubDate) {
      const d = new Date(pubDate);
      if (!Number.isNaN(d.getTime())) {
        date = d.toISOString().slice(0, 10);
      }
    }
    items.push({
      id: link.replace(/https?:\/\/[^/]+/, '').replace(/\W+/g, '-') || `post-${items.length}`,
      date: date || '2026',
      category: 'GBlog',
      title,
      url: link,
    });
  }
  return items;
}

export async function handleGblogRequest(_req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch('https://linsk27.github.io/index.xml', {
      signal: controller.signal,
      headers: { Accept: 'application/xml, text/xml' },
    });
    clearTimeout(timer);
    if (resp.ok) {
      const xml = await resp.text();
      const parsed = parseRssItems(xml);
      if (parsed.length > 0) {
        res.statusCode = 200;
        res.end(JSON.stringify({ source: 'live-rss', articles: parsed }));
        return;
      }
    }
  } catch {
    clearTimeout(timer);
  }

  res.statusCode = 200;
  res.end(JSON.stringify({ source: 'snapshot', articles: FALLBACK_ARTICLES }));
}

export default handleGblogRequest;
