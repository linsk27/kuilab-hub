const ALLOWED_IMAGE_HOSTS = new Set(['gblog.kuilab.cn', 'linsk27.github.io']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB safety cap
const MEM_CACHE = new Map(); // Small in-process LRU cache for fast local preview & warm serverless instances
const MAX_CACHE_ENTRIES = 36;

function setMemCache(key, entry) {
  if (MEM_CACHE.has(key)) MEM_CACHE.delete(key);
  MEM_CACHE.set(key, entry);
  if (MEM_CACHE.size > MAX_CACHE_ENTRIES) {
    const oldestKey = MEM_CACHE.keys().next().value;
    if (oldestKey) MEM_CACHE.delete(oldestKey);
  }
}

export async function handleImageProxyRequest(req, res) {
  let rawTarget = '';
  try {
    const parsedReq = new URL(req?.url || '/', 'http://localhost');
    rawTarget = (parsedReq.searchParams.get('u') || '').trim();
  } catch {
    rawTarget = '';
  }

  if (!rawTarget) {
    res.statusCode = 400;
    res.end('Missing u parameter');
    return;
  }

  let targetUrl;
  try {
    targetUrl = new URL(rawTarget);
  } catch {
    res.statusCode = 400;
    res.end('Invalid URL');
    return;
  }

  const host = targetUrl.hostname.toLowerCase();
  if (
    (targetUrl.protocol !== 'https:' && targetUrl.protocol !== 'http:') ||
    !ALLOWED_IMAGE_HOSTS.has(host)
  ) {
    res.statusCode = 403;
    res.end('Host not allowed');
    return;
  }

  const cacheKey = targetUrl.href;
  const cached = MEM_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
    res.statusCode = 200;
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (cached.contentType.includes('svg')) {
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }
    res.setHeader(
      'Cache-Control',
      'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000'
    );
    res.setHeader('X-Kui-Img-Cache', 'HIT');
    res.end(cached.buf);
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const upstream = await fetch(cacheKey, {
      signal: controller.signal,
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        'User-Agent': 'KuiLab-Edge-ImageProxy/1.0',
      },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      res.statusCode = upstream.status === 404 ? 404 : 502;
      res.end('Upstream image error');
      return;
    }

    const contentType = (upstream.headers.get('content-type') || 'image/png').split(';')[0].trim();
    if (!contentType.startsWith('image/')) {
      res.statusCode = 415;
      res.end('Not an image');
      return;
    }

    const arrBuf = await upstream.arrayBuffer();
    if (arrBuf.byteLength > MAX_IMAGE_BYTES) {
      res.statusCode = 413;
      res.end('Image too large');
      return;
    }

    const buf = Buffer.from(arrBuf);
    setMemCache(cacheKey, { buf, contentType, ts: Date.now() });

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (contentType.includes('svg')) {
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }
    res.setHeader(
      'Cache-Control',
      'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000'
    );
    res.setHeader('X-Kui-Img-Cache', 'MISS');
    res.end(buf);
  } catch {
    clearTimeout(timer);
    res.statusCode = 504;
    res.end('Image fetch timeout');
  }
}

export default handleImageProxyRequest;
