/**
 * Cross-Browser Mobile Speech-to-Text Endpoint (/api/stt).
 * Accepts raw recorded audio (webm/mp4/ogg/wav) from MediaRecorder so mobile Chrome, WeChat,
 * Safari, and domestic China browsers all capture speech without Google Speech API dependency.
 *
 * Supported providers (checked in order):
 * 1. SILICONFLOW_API_KEY -> FunAudioLLM/SenseVoiceSmall (FREE tier, ultra-fast in China/HK)
 * 2. GROQ_API_KEY        -> whisper-large-v3-turbo (FREE tier, ultra-fast on Vercel hkg1)
 * 3. ZHIPU_STT_ENABLED=1 + ZHIPU_API_KEY -> glm-asr-2512
 */

import { isVoiceApiEnabled } from '../shared/http-utils.js';

const ipHits = new Map();

function isRateLimited(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'local';
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return false;

  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((ts) => now - ts < 60_000);
  if (list.length >= 25) {
    ipHits.set(ip, list);
    return true;
  }
  list.push(now);
  ipHits.set(ip, list);
  return false;
}

function getProvider() {
  const sfKey = (process.env.SILICONFLOW_API_KEY || process.env.phone || '').trim();
  if (sfKey) {
    return {
      name: 'siliconflow',
      url: 'https://api.siliconflow.cn/v1/audio/transcriptions',
      key: sfKey,
      model: process.env.SILICONFLOW_STT_MODEL || 'FunAudioLLM/SenseVoiceSmall',
    };
  }
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (groqKey) {
    return {
      name: 'groq',
      url: 'https://api.groq.com/openai/v1/audio/transcriptions',
      key: groqKey,
      model: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
    };
  }
  const zhipuKey = (process.env.ZHIPU_API_KEY || '').trim();
  if (zhipuKey && process.env.ZHIPU_STT_ENABLED === '1') {
    return {
      name: 'zhipu',
      url: 'https://open.bigmodel.cn/api/paas/v4/audio/transcriptions',
      key: zhipuKey,
      model: 'glm-asr-2512',
    };
  }
  return null;
}

function extFromMime(mime) {
  const m = String(mime || '').toLowerCase();
  if (m.includes('mp4') || m.includes('m4a')) return 'm4a';
  if (m.includes('ogg')) return 'ogg';
  if (m.includes('wav')) return 'wav';
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
  return 'webm';
}

export async function handleSttRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (!isVoiceApiEnabled()) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET') {
      res.statusCode = 200;
      res.end(JSON.stringify({ ready: false, disabled: true }));
    } else {
      res.statusCode = 503;
      res.end(JSON.stringify({ error: 'Voice STT API is currently disabled', ready: false }));
    }
    return;
  }

  const provider = getProvider();

  if (req.method === 'GET') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ ready: Boolean(provider), provider: provider?.name || null }));
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end();
    return;
  }

  if (isRateLimited(req)) {
    res.statusCode = 429;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Too many STT requests' }));
    return;
  }

  if (!provider) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'STT provider not configured', ready: false }));
    return;
  }

  // Read raw audio bytes (up to 4MB)
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 4 * 1024 * 1024) {
      res.statusCode = 413;
      res.end(JSON.stringify({ error: 'Audio too large' }));
      return;
    }
    chunks.push(chunk);
  }
  const audioBuf = Buffer.concat(chunks);
  if (audioBuf.length < 300) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ text: '' }));
    return;
  }

  const mime = String(req.headers['content-type'] || 'audio/webm').split(';')[0].trim();
  const url = new URL(req.url || '/', 'http://localhost');
  const lang = url.searchParams.get('lang') || 'zh';
  const ext = extFromMime(mime);

  try {
    const fd = new FormData();
    fd.append('model', provider.model);
    fd.append('file', new Blob([audioBuf], { type: mime }), `voice.${ext}`);
    if (provider.name === 'groq' && ['zh', 'en', 'ja', 'fr'].includes(lang)) {
      fd.append('language', lang);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const resp = await fetch(provider.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${provider.key}` },
      body: fd,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: `STT upstream ${resp.status}`, detail: errText.slice(0, 160) }));
      return;
    }

    const data = await resp.json();
    // Clean SenseVoice metadata tags & trailing emotion emojis for crisp intent/slot matching
    const cleaned = String(data?.text || '')
      .replace(/<\|[^|>]+\|>/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .trim();

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ text: cleaned, provider: provider.name }));
  } catch {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'STT request failed' }));
  }
}

export default handleSttRequest;
