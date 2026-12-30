/**
 * Fast, Natural Expressive Neural TTS Endpoint (/api/tts).
 *
 * Provider priority:
 * 1. FISH_AUDIO_API_KEY (+ FISH_AUDIO_VOICE_ID): Fish Audio S1/S2 custom character voice.
 * 2. SILICONFLOW_API_KEY || phone (zh / en / fr): FunAudioLLM/CosyVoice2-0.5B:bella
 *    (~1.0s latency — 4x faster than EdgeTTS, ultra-human expressive delivery & laughter!).
 * 3. Fallback / ja: Microsoft Edge Neural `en-US-EmmaMultilingualNeural` (+0Hz..+10Hz natural range).
 */
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { isVoiceApiEnabled, readJsonBody } from '../shared/http-utils.js';

const UNIFIED_EDGE_VOICE = 'en-US-EmmaMultilingualNeural';

const MOOD_PROSODY = {
  cheerful: { pitch: '+6Hz', rate: '+4%', cosySpeed: 1.07 },
  excited: { pitch: '+10Hz', rate: '+7%', cosySpeed: 1.13 },
  cozy: { pitch: '+0Hz', rate: '-4%', cosySpeed: 0.96 },
  playful: { pitch: '+8Hz', rate: '+5%', cosySpeed: 1.09 },
  shy: { pitch: '+2Hz', rate: '-2%', cosySpeed: 0.99 },
};

const MAX_CACHE = 64;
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
  if (list.length >= 40) {
    ipHits.set(ip, list);
    return true;
  }
  list.push(now);
  ipHits.set(ip, list);
  return false;
}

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
    .slice(0, 220);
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
  const timer = setTimeout(() => controller.abort(), 7500);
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

/** Fast ~1.0s expressive CosyVoice2-0.5B:bella via SiliconFlow (zh / en / fr) */
async function synthesizeCosyVoice2(text, lang, mood) {
  if (lang === 'ja') return null; // Keep EdgeTTS for Japanese to avoid kanji looping
  const apiKey = (process.env.SILICONFLOW_API_KEY || process.env.phone || '').trim();
  if (!apiKey) return null;

  const prosody = MOOD_PROSODY[mood] || MOOD_PROSODY.cheerful;
  const voiceName = process.env.SILICONFLOW_TTS_VOICE || 'FunAudioLLM/CosyVoice2-0.5B:bella';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const resp = await fetch('https://api.siliconflow.cn/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'FunAudioLLM/CosyVoice2-0.5B',
        input: text,
        voice: voiceName,
        response_format: 'mp3',
        speed: prosody.cosySpeed,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const arr = await resp.arrayBuffer();
    return arr.byteLength > 300 ? Buffer.from(arr) : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function synthesizeNaturalMp3(text, lang, mood) {
  const fishBuf = await synthesizeFishAudio(text);
  if (fishBuf) return fishBuf;

  const cosyBuf = await synthesizeCosyVoice2(text, lang, mood);
  if (cosyBuf) return cosyBuf;

  const prosody = MOOD_PROSODY[mood] || MOOD_PROSODY.cheerful;
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(UNIFIED_EDGE_VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { pitch: prosody.pitch, rate: prosody.rate });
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

  if (!isVoiceApiEnabled()) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: 'Voice TTS API is currently disabled' }));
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
    let body;
    try {
      body = await readJsonBody(req, 16 * 1024);
    } catch (err) {
      res.statusCode = err?.statusCode || 413;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Payload too large' }));
      return;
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
    const mp3 = await synthesizeNaturalMp3(text, lang, mood);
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
