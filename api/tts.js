/**
 * Unified Multilingual Natural Female Neural TTS Endpoint (/api/tts).
 * Powered by Microsoft Edge Neural Voice (en-US-AvaMultilingualNeural) so zh / en / ja / fr
 * all share ONE consistent, warm, natural female vocal timbre.
 */
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const UNIFIED_VOICE = 'en-US-AvaMultilingualNeural';
const MAX_CACHE = 40;
const audioCache = new Map();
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
  if (list.length >= 30) {
    ipHits.set(ip, list);
    return true;
  }
  list.push(now);
  ipHits.set(ip, list);
  return false;
}

/** Strip Markdown, URLs, and code fences so spoken replies sound 100% conversational and natural */
function cleanSpokenText(raw) {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*•>]\s+/gm, '')
    .replace(/^\d+[.)、]\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

async function synthesizeMp3(text) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(UNIFIED_VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text);
      const chunks = [];
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('TTS timeout')), 7500);
        audioStream.on('data', (c) => chunks.push(c));
        audioStream.on('end', () => {
          clearTimeout(timer);
          resolve();
        });
        audioStream.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });
      const buf = Buffer.concat(chunks);
      if (buf.length > 0) return buf;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('TTS synthesis failed');
}

export async function handleTtsRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    res.statusCode = 405;
    res.end();
    return;
  }

  if (isRateLimited(req)) {
    res.statusCode = 429;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Too many TTS requests' }));
    return;
  }

  let rawText = '';
  if (req.method === 'GET') {
    const u = new URL(req.url || '/', 'http://localhost');
    rawText = u.searchParams.get('text') || '';
  } else {
    let body = req.body;
    if (!body || typeof body === 'string') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      } catch {
        body = {};
      }
    }
    rawText = String(body?.text || '');
  }

  const text = cleanSpokenText(rawText);
  if (!text) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Empty text' }));
    return;
  }

  const cached = audioCache.get(text);
  if (cached) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(cached);
    return;
  }

  try {
    const mp3 = await synthesizeMp3(text);
    if (audioCache.size >= MAX_CACHE) {
      const firstKey = audioCache.keys().next().value;
      if (firstKey) audioCache.delete(firstKey);
    }
    audioCache.set(text, mp3);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(mp3);
  } catch {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'TTS service temporarily unavailable' }));
  }
}

export default handleTtsRequest;
