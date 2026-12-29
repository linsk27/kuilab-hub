/**
 * Natural Expressive Unified-Timbre Neural TTS Endpoint (/api/tts).
 *
 * Provider priority:
 * 1. FISH_AUDIO_API_KEY (+ optional FISH_AUDIO_VOICE_ID): Fish Audio S1/S2 — ultra-lifelike human
 *    breathing, laughter, and exact cross-lingual voice cloning (e.g. any anime/virtual-idol voice).
 * 2. Default (Zero-cost, always-on): Microsoft Edge Neural `en-US-EmmaMultilingualNeural` in ONE
 *    cohesive synthesis pass with natural subtle pitch (+0Hz..+11Hz, zero robotic formant buzz)
 *    and unified timbre across zh / en / ja / fr.
 */
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const UNIFIED_VOICE = 'en-US-EmmaMultilingualNeural';

// Natural human-range prosody per mood (kept gentle to eliminate synthetic pitch artifacts)
const MOOD_PROSODY = {
  cheerful: { pitch: '+6Hz', rate: '+4%' },
  excited: { pitch: '+10Hz', rate: '+7%' },
  cozy: { pitch: '+0Hz', rate: '-4%' },
  playful: { pitch: '+8Hz', rate: '+5%' },
  shy: { pitch: '+2Hz', rate: '-2%' },
};

const MAX_CACHE = 48;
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

/** Clean Markdown, mood tags, emojis, and URLs for smooth natural spoken delivery */
function cleanSpokenText(raw) {
  return String(raw || '')
    .replace(/\[mood:[a-z]+\]/gi, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*•>]\s+/gm, '')
    .replace(/^\d+[.)、]\s*/gm, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

async function synthesizeFishAudio(text) {
  const apiKey = (process.env.FISH_AUDIO_API_KEY || '').trim();
  if (!apiKey) return null;

  const voiceId = (process.env.FISH_AUDIO_VOICE_ID || '').trim();
  const payload = {
    text,
    format: 'mp3',
    mp3_bitrate: 64,
    latency: 'balanced',
    ...(voiceId ? { reference_id: voiceId } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const resp = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        model: process.env.FISH_AUDIO_MODEL || 'speech-1.6',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const arr = await resp.arrayBuffer();
    return arr.byteLength > 200 ? Buffer.from(arr) : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function synthesizeNaturalUnifiedMp3(text, mood) {
  // 1. Prefer Fish Audio S1/S2 if configured for studio-grade anime character voice cloning
  const fishBuf = await synthesizeFishAudio(text);
  if (fishBuf) return fishBuf;

  // 2. Cohesive single-pass Edge Multilingual Neural synthesis (zero choppy splices or pitch buzz)
  const prosody = MOOD_PROSODY[mood] || MOOD_PROSODY.cheerful;
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(UNIFIED_VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, prosody);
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
  let lang = 'zh';
  let mood = 'cheerful';

  if (req.method === 'GET') {
    const u = new URL(req.url || '/', 'http://localhost');
    rawText = u.searchParams.get('text') || '';
    lang = u.searchParams.get('lang') || 'zh';
    mood = u.searchParams.get('mood') || 'cheerful';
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
    lang = String(body?.lang || 'zh');
    mood = String(body?.mood || 'cheerful');
  }

  if (!MOOD_PROSODY[mood]) mood = 'cheerful';

  const text = cleanSpokenText(rawText);
  if (!text) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Empty text' }));
    return;
  }

  const cacheKey = `${lang}|${mood}|${text}`;
  const cached = audioCache.get(cacheKey);
  if (cached) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(cached);
    return;
  }

  try {
    const mp3 = await synthesizeNaturalUnifiedMp3(text, mood);
    if (audioCache.size >= MAX_CACHE) {
      const firstKey = audioCache.keys().next().value;
      if (firstKey) audioCache.delete(firstKey);
    }
    audioCache.set(cacheKey, mp3);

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
