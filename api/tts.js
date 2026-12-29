/**
 * Expressive Anime Mascot Neural TTS Endpoint (/api/tts).
 * Features cute youthful anime-girl voice mapping per language + 5 live emotional moods
 * + clause-level dynamic pitch & speed modulation (parallel synthesis & seamless MP3 join).
 */
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// Single unified bright virtual-idol (Miku-inspired crystal anime voice) across ALL 4 languages!
const UNIFIED_VOICE = 'en-US-EmmaMultilingualNeural';
const BASE_PITCH = 30;
const BASE_RATE = 8;

const VOICE_PROFILES = {
  zh: { voice: UNIFIED_VOICE, basePitch: BASE_PITCH, baseRate: BASE_RATE },
  en: { voice: UNIFIED_VOICE, basePitch: BASE_PITCH, baseRate: BASE_RATE },
  ja: { voice: UNIFIED_VOICE, basePitch: BASE_PITCH, baseRate: BASE_RATE },
  fr: { voice: UNIFIED_VOICE, basePitch: BASE_PITCH, baseRate: BASE_RATE },
};

const MOOD_OFFSETS = {
  cheerful: { pitch: 2, rate: 2 },
  excited: { pitch: 7, rate: 6 },
  cozy: { pitch: -6, rate: -6 },
  playful: { pitch: 4, rate: 5 },
  shy: { pitch: -2, rate: -4 },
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

/** Strip Markdown, mood tags, emojis, and URLs so spoken cadence is clean and expressive */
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

/** Split into 1..3 expressive spoken clauses so each sentence gets tailored intonation */
function splitClauses(text) {
  const raw = text
    .split(/(?<=[！？。!?～~])\s*/u)
    .map((s) => s.trim())
    .filter(Boolean);
  if (raw.length <= 1) return [text];
  if (raw.length <= 3) return raw;
  // Merge tail clauses to keep parallel latency ultra-fast (max 3 segments)
  return [raw[0], raw[1], raw.slice(2).join(' ')];
}

function formatSigned(val, unit) {
  const clamped = Math.round(val);
  return `${clamped >= 0 ? '+' : ''}${clamped}${unit}`;
}

async function synthesizeClause(voice, text, pitchHz, ratePct) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, {
        pitch: formatSigned(pitchHz, 'Hz'),
        rate: formatSigned(ratePct, '%'),
      });
      const chunks = [];
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('TTS timeout')), 7000);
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
  throw lastErr || new Error('TTS clause failed');
}

async function synthesizeExpressiveMp3(text, lang, mood) {
  const profile = VOICE_PROFILES[lang] || VOICE_PROFILES.zh;
  const moodOff = MOOD_OFFSETS[mood] || MOOD_OFFSETS.cheerful;
  const clauses = splitClauses(text);

  const buffers = await Promise.all(
    clauses.map((clause, idx) => {
      let pitch = profile.basePitch + moodOff.pitch;
      let rate = profile.baseRate + moodOff.rate;

      // Dynamic punctuation & melodic arc intonation per clause
      if (/[！!]/.test(clause)) {
        pitch += 4;
        rate += 4;
      } else if (/[？?]/.test(clause)) {
        pitch += 5;
        rate += 0;
      } else if (/[～~]/.test(clause)) {
        pitch -= 2;
        rate -= 3;
      } else if (idx > 0 && idx === clauses.length - 1) {
        // Gentle melodic variation on closing clause
        pitch += mood === 'cozy' ? -2 : 2;
      }

      pitch = Math.max(12, Math.min(42, pitch));
      rate = Math.max(-8, Math.min(20, rate));
      return synthesizeClause(profile.voice, clause, pitch, rate);
    })
  );

  return Buffer.concat(buffers);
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

  if (!VOICE_PROFILES[lang]) lang = 'zh';
  if (!MOOD_OFFSETS[mood]) mood = 'cheerful';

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
    const mp3 = await synthesizeExpressiveMp3(text, lang, mood);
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
