/**
 * Shared HTTP utilities for Vercel Serverless, Vite dev middleware, and standalone Node server.mjs.
 */

export function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  return (
    (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'local'
  );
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
