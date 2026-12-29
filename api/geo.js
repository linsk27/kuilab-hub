/**
 * Visitor IP / VPN Geolocation -> Default Language Endpoint
 *
 * Works across:
 * 1. Edge / CDN headers (Cloudflare CF-IPCountry, Vercel X-Vercel-IP-Country, Nginx X-Country-Code)
 * 2. Production standalone server (Alibaba Cloud / Nginx X-Forwarded-For / X-Real-IP / remoteAddress)
 * 3. Local dev/preview (detects system VPN egress IP and flags `isLocal: true` for browser-proxy awareness)
 */

const ZH_COUNTRIES = new Set(['CN', 'HK', 'MO', 'TW']);
const JA_COUNTRIES = new Set(['JP']);
const FR_COUNTRIES = new Set([
  'FR', 'BE', 'MC', 'LU', 'SN', 'CI', 'MA', 'TN', 'DZ',
  'BF', 'ML', 'NE', 'TD', 'GA', 'CG', 'CD', 'CM', 'MG',
]);
const BILINGUAL_FR = new Set(['CH', 'CA']);

// In-memory cache keyed by public IP (15-min TTL; VPN IP change automatically misses cache)
const ipCache = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

function normalizeIp(raw) {
  if (!raw) return '';
  let ip = String(raw).split(',')[0].trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip.startsWith('[') && ip.includes(']')) ip = ip.slice(1, ip.indexOf(']'));
  return ip;
}

function isPrivateOrLoopback(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip === 'localhost' || ip === '0.0.0.0') return true;
  if (ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;
  return false;
}

export function countryToLang(countryCode, acceptLanguage = '') {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (ZH_COUNTRIES.has(cc)) return 'zh';
  if (JA_COUNTRIES.has(cc)) return 'ja';
  if (FR_COUNTRIES.has(cc)) return 'fr';
  if (BILINGUAL_FR.has(cc)) {
    return /^fr\b/i.test(String(acceptLanguage || '')) ? 'fr' : 'en';
  }
  if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1') {
    return 'en';
  }
  // Fallback to browser Accept-Language if geo lookup is unavailable
  const al = String(acceptLanguage || '').toLowerCase();
  if (al.startsWith('ja')) return 'ja';
  if (al.startsWith('fr')) return 'fr';
  if (al.startsWith('en')) return 'en';
  return 'zh';
}

function extractClientIp(req) {
  const headers = req.headers || {};
  const candidates = [
    headers['cf-connecting-ip'],
    headers['x-real-ip'],
    headers['x-forwarded-for'],
    req.socket?.remoteAddress,
    req.connection?.remoteAddress,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    // For X-Forwarded-For chains, prefer the first public IP
    const parts = String(raw).split(',');
    for (const part of parts) {
      const ip = normalizeIp(part);
      if (ip && !isPrivateOrLoopback(ip)) return { ip, isLocal: false };
    }
  }
  return { ip: normalizeIp(req.socket?.remoteAddress || '127.0.0.1'), isLocal: true };
}

async function lookupIpExternal(targetIp) {
  const ipSeg = targetIp ? encodeURIComponent(targetIp) : '';

  // Provider 1: ip-api.com (fast ~400ms, includes city, no key required)
  try {
    const url = ipSeg
      ? `http://ip-api.com/json/${ipSeg}?fields=status,countryCode,country,city`
      : 'http://ip-api.com/json/?fields=status,countryCode,country,city';
    const r = await fetch(url, { signal: AbortSignal.timeout(2600) });
    if (r.ok) {
      const d = await r.json();
      if (d?.status === 'success' && d.countryCode) {
        return {
          country: String(d.countryCode).toUpperCase(),
          city: d.city || '',
          source: 'ip-api',
        };
      }
    }
  } catch {
    // fall through
  }

  // Provider 2: api.country.is (Cloudflare edge HTTPS, reliable on VPN IPs)
  try {
    const url = ipSeg ? `https://api.country.is/${ipSeg}` : 'https://api.country.is/';
    const r = await fetch(url, { signal: AbortSignal.timeout(2600) });
    if (r.ok) {
      const d = await r.json();
      if (d?.country) {
        return {
          country: String(d.country).toUpperCase(),
          city: '',
          source: 'country.is',
        };
      }
    }
  } catch {
    // fall through
  }

  // Provider 3: get.geojs.io (HTTPS fallback)
  try {
    const url = ipSeg
      ? `https://get.geojs.io/v1/ip/country/${ipSeg}.json`
      : 'https://get.geojs.io/v1/ip/country.json';
    const r = await fetch(url, { signal: AbortSignal.timeout(2600) });
    if (r.ok) {
      const d = await r.json();
      if (d?.country) {
        return {
          country: String(d.country).toUpperCase(),
          city: '',
          source: 'geojs',
        };
      }
    }
  } catch {
    // fall through
  }

  return null;
}

export async function handleGeoRequest(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const headers = req.headers || {};
  const acceptLanguage = String(headers['accept-language'] || '');
  const { ip, isLocal } = extractClientIp(req);

  // 1. Zero-latency CDN / Reverse Proxy country headers (Cloudflare / Vercel / Nginx GeoIP)
  const edgeCountry = String(
    headers['cf-ipcountry'] ||
      headers['x-vercel-ip-country'] ||
      headers['x-country-code'] ||
      headers['x-geo-country'] ||
      ''
  )
    .trim()
    .toUpperCase();

  if (/^[A-Z]{2}$/.test(edgeCountry) && edgeCountry !== 'XX' && edgeCountry !== 'T1') {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        country: edgeCountry,
        city: String(headers['x-vercel-ip-city'] || ''),
        lang: countryToLang(edgeCountry, acceptLanguage),
        isLocal: false,
        source: 'edge-header',
      })
    );
    return;
  }

  // 2. Cached public IP lookup
  if (!isLocal && ipCache.has(ip)) {
    const cached = ipCache.get(ip);
    if (Date.now() - cached.ts < CACHE_TTL_MS) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          country: cached.country,
          city: cached.city,
          lang: countryToLang(cached.country, acceptLanguage),
          isLocal: false,
          source: `${cached.source}-cache`,
        })
      );
      return;
    }
    ipCache.delete(ip);
  }

  // 3. Live IP geolocation (for localhost/LAN, queries outbound egress IP to reflect system VPN)
  const looked = await lookupIpExternal(isLocal ? '' : ip);
  if (looked) {
    if (!isLocal) {
      if (ipCache.size > 500) {
        const firstKey = ipCache.keys().next().value;
        if (firstKey) ipCache.delete(firstKey);
      }
      ipCache.set(ip, { ...looked, ts: Date.now() });
    }
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        country: looked.country,
        city: looked.city,
        lang: countryToLang(looked.country, acceptLanguage),
        isLocal,
        source: looked.source,
      })
    );
    return;
  }

  // 4. Graceful fallback when offline
  res.statusCode = 200;
  res.end(
    JSON.stringify({
      country: '',
      city: '',
      lang: countryToLang('', acceptLanguage),
      isLocal,
      source: 'accept-language-fallback',
    })
  );
}

export default handleGeoRequest;
