import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAllowedOrigin, isIpRateLimited, readJsonBody } from '../shared/http-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp' : path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'kuilab-guestbook.json');
const LEGACY_STORE_PATH = path.join(__dirname, '..', 'data', 'guestbook.json');
const KV_KEY = 'kuilab:guestbook:v1';

const SEED_ENTRIES = [
  {
    id: 'seed-1',
    name: '404_@林达',
    message: '欢迎来 KuiLab 逛逛，画一笔留个记号再走。',
    createdAt: '2026-12-28T10:00:00.000Z',
    strokes: [
      [[14, 30], [18, 10], [24, 24], [34, 10], [32, 30]],
      [[44, 18], [56, 18], [52, 28], [66, 26]],
      [[74, 22], [86, 14], [82, 28]],
    ],
  },
  {
    id: 'seed-2',
    name: 'KUI Agent',
    message: '已接入 GBlog 实时 RSS 与 GitHub 仓库记忆，欢迎随时提问。',
    createdAt: '2026-12-29T02:00:00.000Z',
    strokes: [
      [[18, 22], [30, 12], [42, 28], [54, 12], [66, 28], [78, 18]],
    ],
  },
];

let memEntries = null;

// Per-IP write rate limit (max 6 posts / 5 min)
const postHits = new Map();
function isPostLimited(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'local';
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return false;
  const now = Date.now();
  const list = (postHits.get(ip) || []).filter((ts) => now - ts < 5 * 60_000);
  if (list.length >= 6) return true;
  list.push(now);
  postHits.set(ip, list);
  return false;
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

async function kvRead() {
  const kv = getKvConfig();
  if (!kv) return null;
  try {
    const r = await fetch(`${kv.url}/get/${encodeURIComponent(KV_KEY)}`, {
      headers: { Authorization: `Bearer ${kv.token}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d?.result) return SEED_ENTRIES;
    const parsed = typeof d.result === 'string' ? JSON.parse(d.result) : d.result;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_ENTRIES;
  } catch {
    return null;
  }
}

async function kvWrite(entries) {
  const kv = getKvConfig();
  if (!kv) return false;
  try {
    const r = await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', KV_KEY, JSON.stringify(entries.slice(0, 60))]),
      signal: AbortSignal.timeout(3000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

function readLocalFile() {
  try {
    const target = !IS_VERCEL && fs.existsSync(LEGACY_STORE_PATH) ? LEGACY_STORE_PATH : STORE_PATH;
    if (!fs.existsSync(target)) {
      if (!IS_VERCEL) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(LEGACY_STORE_PATH, JSON.stringify(SEED_ENTRIES, null, 2), 'utf8');
      }
      return memEntries || SEED_ENTRIES;
    }
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_ENTRIES;
  } catch {
    return memEntries || SEED_ENTRIES;
  }
}

function writeLocalFile(entries) {
  memEntries = entries.slice(0, 60);
  try {
    const target = IS_VERCEL ? STORE_PATH : LEGACY_STORE_PATH;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(memEntries, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

async function loadEntries() {
  const kvData = await kvRead();
  if (kvData) {
    memEntries = kvData;
    return kvData;
  }
  return readLocalFile();
}

async function saveEntries(entries) {
  const sliced = entries.slice(0, 60);
  memEntries = sliced;
  const savedKv = await kvWrite(sliced);
  if (savedKv) return true;
  return writeLocalFile(sliced);
}

function sanitizeStrokes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const stroke of raw.slice(0, 24)) {
    if (!Array.isArray(stroke)) continue;
    const pts = [];
    for (const pt of stroke.slice(0, 90)) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push([
          Math.max(0, Math.min(100, Math.round(x * 10) / 10)),
          Math.max(0, Math.min(40, Math.round(y * 10) / 10)),
        ]);
      }
    }
    if (pts.length >= 2) out.push(pts);
  }
  return out;
}

export async function handleGuestbookRequest(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === 'GET') {
    const entries = await loadEntries();
    res.statusCode = 200;
    res.end(JSON.stringify({ entries, storage: getKvConfig() ? 'kv' : IS_VERCEL ? 'ephemeral' : 'file' }));
    return;
  }

  if (req.method === 'POST') {
    if (!isAllowedOrigin(req)) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: 'Forbidden origin' }));
      return;
    }
    if (isPostLimited(req) || (await isIpRateLimited(req, 'guestbook', 5, 300))) {
      res.statusCode = 429;
      res.end(JSON.stringify({ error: '留言太频繁，请稍后再试' }));
      return;
    }

    let body;
    try {
      body = await readJsonBody(req, 64 * 1024);
    } catch (err) {
      res.statusCode = err?.statusCode || 413;
      res.end(JSON.stringify({ error: '签名数据过大' }));
      return;
    }

    const name = String(body?.name || '访客').trim().slice(0, 24) || '访客';
    const message = String(body?.message || '').trim().slice(0, 140);
    const strokes = sanitizeStrokes(body?.strokes);

    if (!message && strokes.length === 0) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: '请写一句话或画一笔签名' }));
      return;
    }

    const entry = {
      id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      message,
      strokes,
      createdAt: new Date().toISOString(),
    };

    const existing = await loadEntries();
    const updated = [entry, ...existing].slice(0, 60);
    await saveEntries(updated);

    res.statusCode = 201;
    res.end(JSON.stringify({ entry, entries: updated }));
    return;
  }

  res.statusCode = 405;
  res.end(JSON.stringify({ error: 'Method not allowed' }));
}

export default handleGuestbookRequest;
