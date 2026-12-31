import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAllowedOrigin, isIpRateLimited } from '../shared/http-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp' : path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'kuilab-visits.json');
const SITE_URL = 'https://www.kuilab.cn/';
const KV_PV_KEY = 'kuilab:visits:pv:v1';
const KV_UV_KEY = 'kuilab:visits:uv:v1';
const KV_ONLINE_KEY = 'kuilab:visits:online:v1';
const ONLINE_TTL_MS = 65_000;

let memStats = { pv: 1, uv: 1 };
const memOnline = new Map(); // sid -> lastSeenMs

function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown';
  return ip;
}

function hashVisitor(req) {
  const ip = getClientIp(req);
  const ua = String(req.headers?.['user-agent'] || '').slice(0, 120);
  return crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16);
}

function touchMemOnline(sid) {
  const now = Date.now();
  if (sid) memOnline.set(sid, now);
  for (const [k, ts] of memOnline) {
    if (now - ts > ONLINE_TTL_MS) memOnline.delete(k);
  }
  return Math.max(1, memOnline.size);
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

async function kvPipeline(commands) {
  const kv = getKvConfig();
  if (!kv) return null;
  try {
    const r = await fetch(`${kv.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function handleKv(req, increment, sid) {
  const kv = getKvConfig();
  if (!kv) return null;
  const now = Date.now();
  const visitorHash = hashVisitor(req);
  const member = sid || visitorHash;
  const cmds = increment
    ? [
        ['INCR', KV_PV_KEY],
        ['PFADD', KV_UV_KEY, visitorHash],
        ['PFCOUNT', KV_UV_KEY],
        ['ZADD', KV_ONLINE_KEY, String(now), member],
        ['ZREMRANGEBYSCORE', KV_ONLINE_KEY, '0', String(now - ONLINE_TTL_MS)],
        ['ZCARD', KV_ONLINE_KEY],
      ]
    : [
        ['GET', KV_PV_KEY],
        ['PFCOUNT', KV_UV_KEY],
        ['ZADD', KV_ONLINE_KEY, String(now), member],
        ['ZREMRANGEBYSCORE', KV_ONLINE_KEY, '0', String(now - ONLINE_TTL_MS)],
        ['ZCARD', KV_ONLINE_KEY],
      ];
  const res = await kvPipeline(cmds);
  if (!Array.isArray(res)) return null;
  const pv = Math.max(1, Number(res[0]?.result) || 1);
  const uv = Math.max(1, Number(increment ? res[2]?.result : res[1]?.result) || 1);
  const online = Math.max(1, Number(increment ? res[5]?.result : res[4]?.result) || 1);
  return { pv, uv, online, source: 'kv' };
}

async function handleVercount(req, increment, sid) {
  const online = touchMemOnline(sid);
  // For heartbeat or read-only GET when we already have a warm count, return cached PV/UV without inflating PV
  if (!increment && memStats.pv > 1) {
    return { ...memStats, online, source: 'vercount-cache' };
  }
  try {
    const ip = getClientIp(req);
    const r = await fetch('https://events.vercount.one/api/v2/log', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': String(req.headers?.['user-agent'] || 'KuiLab-Client/1.0'),
        ...(ip && ip !== 'unknown' && ip !== '127.0.0.1' && ip !== '::1'
          ? { 'X-Forwarded-For': ip }
          : {}),
      },
      body: JSON.stringify({ url: SITE_URL, token: '' }),
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return null;
    const json = await r.json();
    const d = json?.data;
    if (!d) return null;
    const rawPv = Number(d.site_pv);
    const rawUv = Number(d.site_uv);
    if (!Number.isFinite(rawPv) || rawPv <= 0) return null;
    const pv = Math.max(1, Math.round(rawPv));
    const uv = Math.max(1, Number.isFinite(rawUv) && rawUv > 0 ? Math.round(rawUv) : Math.ceil(pv * 0.65));
    memStats = { pv, uv };
    return { pv, uv, online, source: 'vercount' };
  } catch {
    return null;
  }
}

function handleLocalFallback(req, increment, sid) {
  const online = touchMemOnline(sid);
  let state = { pv: 1, visitors: [] };
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (parsed && typeof parsed.pv === 'number') {
        state = {
          pv: Math.max(1, parsed.pv),
          visitors: Array.isArray(parsed.visitors) ? parsed.visitors.slice(-5000) : [],
        };
      }
    }
  } catch {
    // ignore
  }

  if (increment) {
    const h = hashVisitor(req);
    state.pv += 1;
    if (!state.visitors.includes(h)) {
      state.visitors.push(h);
    }
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(state), 'utf8');
    } catch {
      // ignore
    }
  }

  const uv = Math.max(1, state.visitors.length);
  memStats = { pv: state.pv, uv };
  return { pv: state.pv, uv, online, source: 'local' };
}

export async function handleVisitsRequest(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let sid = '';
  let isHeartbeat = false;
  try {
    const parsed = new URL(req?.url || '/', 'http://localhost');
    sid = (parsed.searchParams.get('sid') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    isHeartbeat = parsed.searchParams.get('hb') === '1';
  } catch {
    // ignore
  }

  const isPost = req.method === 'POST';
  if (isPost && !isAllowedOrigin(req)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: 'Forbidden origin' }));
    return;
  }

  let increment = isPost && !isHeartbeat;
  if (increment && (await isIpRateLimited(req, 'visits-pv', 4, 60))) {
    // Softly downgrade burst POST spam to read-only so bots cannot inflate PV
    increment = false;
  }
  const effectiveSid = sid || hashVisitor(req);

  const result =
    (await handleKv(req, increment, effectiveSid)) ||
    (await handleVercount(req, increment, effectiveSid)) ||
    handleLocalFallback(req, increment, effectiveSid);

  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, ...result }));
}

export default handleVisitsRequest;
