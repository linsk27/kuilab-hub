/**
 * Shared HTTP & Security utilities for Vercel Serverless, Vite dev middleware, and standalone Node server.mjs.
 * - Origin / Referer validation for state-changing / quota-consuming POST APIs
 * - Distributed Vercel KV / Upstash Redis fixed-window rate limiter with in-memory fallback
 * - Bounded JSON body reader (anti-DoS)
 */
import crypto from 'node:crypto';

const ALLOWED_HOST_RE = /^(localhost|127\.0\.0\.1|(?:[a-z0-9-]+\.)*kuilab\.cn|(?:[a-z0-9-]+\.)*vercel\.app)$/i;
const localRateStore = new Map();

export function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  return (
    (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'local'
  );
}

export function isLocalRequest(req) {
  const ip = getClientIp(req);
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip === 'local';
}

/**
 * Verifies that mutating / LLM POST requests originate from KuiLab itself (or local dev).
 * Blocks casual cross-site quota theft and unauthenticated third-party browser abuse.
 */
export function isAllowedOrigin(req) {
  if (isLocalRequest(req)) return true;
  const origin = String(req.headers?.origin || '').trim();
  const referer = String(req.headers?.referer || '').trim();
  const check = origin || referer;
  if (!check) {
    // Allow same-origin Fetch metadata when present; reject blatant cross-site browser requests
    const secFetchSite = String(req.headers?.['sec-fetch-site'] || '').toLowerCase();
    if (secFetchSite === 'cross-site') return false;
    return true;
  }
  try {
    const u = new URL(check);
    return ALLOWED_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

function getKvConfig() {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  ).trim();
  return url && token ? { url, token } : null;
}

/**
 * Distributed fixed-window IP rate limiter backed by Vercel KV / Upstash Redis,
 * falling back cleanly to in-memory tracking in local dev.
 * Returns `true` if the caller has exceeded `limit` requests within `windowSec`.
 */
export async function isIpRateLimited(req, bucket, limit, windowSec) {
  if (isLocalRequest(req)) return false;

  const ip = getClientIp(req);
  const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
  const kv = getKvConfig();

  if (kv) {
    const windowSlot = Math.floor(Date.now() / (windowSec * 1000));
    const key = `kuilab:rl:${bucket}:${ipHash}:${windowSlot}`;
    try {
      const r = await fetch(`${kv.url}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, String(windowSec + 5)],
        ]),
        signal: AbortSignal.timeout(2000),
      });
      if (r.ok) {
        const res = await r.json();
        const count = Number(res?.[0]?.result) || 0;
        if (count > 0) return count > limit;
      }
    } catch {
      // fall through to local limiter on transient Redis error
    }
  }

  const now = Date.now();
  const windowMs = windowSec * 1000;
  const memKey = `${bucket}:${ipHash}`;
  const list = (localRateStore.get(memKey) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= limit) {
    localRateStore.set(memKey, list);
    return true;
  }
  list.push(now);
  localRateStore.set(memKey, list);
  if (localRateStore.size > 600) {
    for (const [k, v] of localRateStore) {
      if (v.length === 0 || now - v[v.length - 1] > windowMs) localRateStore.delete(k);
    }
  }
  return false;
}

/**
 * Server-side kill switch for paid/cross-border voice APIs (/api/stt and /api/tts).
 * Set ENABLE_VOICE_API=1 in environment variables when migrating to domestic server.
 */
export function isVoiceApiEnabled() {
  return String(process.env.ENABLE_VOICE_API || '').trim() === '1';
}

/**
 * Safely reads & parses a JSON request body with a strict byte cap (prevents oversized payload DoS).
 * Throws an Error with `err.statusCode = 413` if the body exceeds `maxBytes`.
 */
export async function readJsonBody(req, maxBytes = 32 * 1024) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      const err = new Error('Payload too large');
      err.statusCode = 413;
      throw err;
    }
    try {
      return JSON.parse(req.body || '{}');
    } catch {
      return {};
    }
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      const err = new Error('Payload too large');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(buf);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return {};
  }
}
