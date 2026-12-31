import { readJsonBody } from '../shared/http-utils.js';
import { retrieveKnowledge } from '../shared/kb-retriever.js';
import { buildGroundedSystemPrompt } from '../shared/persona.js';
import { resolveSlotsAndRoute } from '../shared/slots.js';

const DEFAULT_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4';
const DEFAULT_MODEL = 'glm-4.7-flash';
const DEFAULT_FALLBACKS = ['glm-4.5-flash', 'glm-4-flash-250414'];

// Lightweight in-memory per-IP rate limiter (25 requests / 60s)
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
  if (ipHits.size > 500) {
    for (const [k, v] of ipHits) {
      if (v.length === 0 || now - v[v.length - 1] > 60_000) ipHits.delete(k);
    }
  }
  return false;
}

function sendSSE(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function callSingleModel({ baseUrl, apiKey, model, messages, maxTokens, res }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);

  const payload = {
    model,
    stream: true,
    temperature: 0.56,
    max_tokens: maxTokens || 960,
    messages,
  };

  if (/^glm-(4\.[5-9]|5)/i.test(model)) {
    payload.thinking = { type: 'disabled' };
  }

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });
    clearTimeout(timer);
    if (!resp.ok || !resp.body) return false;

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    let gotAny = false;
    let leadBuf = '';
    let moodParsed = false;

    const flushDelta = (delta) => {
      if (!delta) return;
      if (!moodParsed) {
        leadBuf += delta;
        const m = leadBuf.match(/^\s*\[mood:(cheerful|excited|cozy|playful|shy)\]\s*/i);
        if (m) {
          moodParsed = true;
          sendSSE(res, 'mood', { mood: m[1].toLowerCase() });
          const rest = leadBuf.slice(m[0].length);
          leadBuf = '';
          if (rest) {
            gotAny = true;
            sendSSE(res, 'token', { delta: rest });
          }
          return;
        }
        // Wait briefly only if leading text could still be `[mood:...]`
        if (leadBuf.trimStart().startsWith('[') && leadBuf.length < 20) {
          return;
        }
        moodParsed = true;
        const out = leadBuf;
        leadBuf = '';
        if (out) {
          gotAny = true;
          sendSSE(res, 'token', { delta: out });
        }
        return;
      }
      gotAny = true;
      sendSSE(res, 'token', { delta });
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const l of lines) {
        const line = l.trim();
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (raw === '[DONE]') continue;
        try {
          const parsed = JSON.parse(raw);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (delta) flushDelta(delta);
        } catch {
          // ignore partial chunks
        }
      }
    }
    if (leadBuf) {
      gotAny = true;
      sendSSE(res, 'token', { delta: leadBuf });
    }
    return gotAny;
  } catch {
    clearTimeout(timer);
    return false;
  }
}

async function streamLiveLLM(prompt, history, kbChunks, slotResult, kbStats, lang, voiceMode, res) {
  const apiKey = (process.env.ZHIPU_API_KEY || process.env.LLM_API_KEY || '').trim();
  if (!apiKey) return null;

  const baseUrl = (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const primary = (process.env.LLM_MODEL || DEFAULT_MODEL).trim();
  const extraFallbacks = (process.env.LLM_FALLBACK_MODELS || DEFAULT_FALLBACKS.join(','))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const candidates = Array.from(new Set([primary, ...extraFallbacks]));

  const safeHistory = Array.isArray(history)
    ? history
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim()
        )
        .slice(-16)
        .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 1200) }))
    : [];

  const LANG_SUFFIX = {
    zh: '\n\n[请严格仅用自然简体中文回答，不要夹杂外语段落。]',
    en: '\n\n[Reply 100% in natural English ONLY. Translate any Chinese terms cleanly; output ZERO Chinese characters.]',
    ja: '\n\n[必ず 100% 自然な日本語のみで回答してください。簡体字中国語を一切混ぜないでください。]',
    fr: '\n\n[Réponds 100 % en français naturel uniquement. Traduis tous les termes chinois ; zéro caractère chinois.]',
  };

  const messages = [
    {
      role: 'system',
      content: buildGroundedSystemPrompt(kbChunks, slotResult, kbStats, lang, voiceMode),
    },
    ...safeHistory,
    { role: 'user', content: `${prompt}${LANG_SUFFIX[lang] || ''}` },
  ];

  const maxTokens = voiceMode ? 110 : 960;
  for (const model of candidates) {
    const ok = await callSingleModel({ baseUrl, apiKey, model, messages, maxTokens, res });
    if (ok) return model;
  }
  return null;
}

export async function handleAgentRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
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
    res.end(JSON.stringify({ error: '请求过于频繁，请稍后再试。' }));
    return;
  }

  let body;
  try {
    body = await readJsonBody(req, 32 * 1024);
  } catch (err) {
    res.statusCode = err?.statusCode || 413;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Payload too large' }));
    return;
  }

  const prompt = String(body?.prompt || '').trim().slice(0, 1200);
  const history = Array.isArray(body?.history) ? body.history : [];
  const lang = ['zh', 'en', 'ja', 'fr'].includes(body?.lang) ? body.lang : 'zh';
  const voiceMode = Boolean(body?.voiceMode);
  if (!prompt) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Empty prompt' }));
    return;
  }

  const t0 = Date.now();
  const slotResult = resolveSlotsAndRoute(prompt, lang);
  const hasKey = Boolean((process.env.ZHIPU_API_KEY || process.env.LLM_API_KEY || '').trim());
  const modelTag = hasKey ? process.env.LLM_MODEL || DEFAULT_MODEL : 'local';

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  sendSSE(res, 'tool', {
    name: `${modelTag} · sync_kb & ${slotResult.tool}`,
    status: 'running',
  });
  sendSSE(res, 'stage', {
    step: 'intent',
    status: 'done',
    detail: slotResult.intent || 'general',
    ms: Math.max(1, Date.now() - t0),
  });
  sendSSE(res, 'stage', {
    step: 'retrieve',
    status: 'running',
    detail: 'sync_kb',
  });

  const defaultMood =
    slotResult.intent === 'emotion'
      ? 'cozy'
      : slotResult.intent === 'navigate' || slotResult.intent === 'play'
        ? 'excited'
        : slotResult.intent === 'ambient' || slotResult.intent === 'theme'
          ? 'playful'
          : 'cheerful';

  sendSSE(res, 'mood', { mood: defaultMood });

  // Ultra-fast <5ms voice path for direct navigation / theme / background commands (zero LLM wait!)
  const isInstantVoiceAction =
    voiceMode &&
    slotResult.action &&
    (slotResult.action.type === 'navigate' ||
      slotResult.action.type === 'set_theme' ||
      slotResult.action.type === 'cycle_ambient');

  if (isInstantVoiceAction) {
    sendSSE(res, 'token', { delta: slotResult.text });
    sendSSE(res, 'tool', {
      name: `instant · ${slotResult.tool}`,
      status: 'done',
      ms: Date.now() - t0,
    });
    sendSSE(res, 'action', slotResult.action);
    sendSSE(res, 'guide', {
      intent: slotResult.intent,
      slots: slotResult.slots,
      routeGuides: slotResult.routeGuides || [],
      followUps: slotResult.followUps || [],
    });
    sendSSE(res, 'done', { ms: Date.now() - t0 });
    res.end();
    return;
  }

  // Context-aware KB retrieval: enrich short follow-ups ("详细说说", "为什么") with the previous user topic
  const prevUserMsg = [...history]
    .reverse()
    .find((m) => m && m.role === 'user' && typeof m.content === 'string' && m.content.trim());
  const retrievalQuery =
    prompt.length < 24 && prevUserMsg
      ? `${prevUserMsg.content.trim().slice(0, 160)} ${prompt}`
      : prompt;

  // Retrieve grounded chunks (<1ms non-blocking static KB in voiceMode unless asking about live GitHub/RSS)
  const needsLive =
    !voiceMode || /(最新|最近|刚更新|github|仓库|动态|rss|博客)/i.test(retrievalQuery);
  const { chunks: kbChunks, stats: kbStats } = await retrieveKnowledge(
    retrievalQuery,
    voiceMode ? 3 : 6,
    { fast: !needsLive }
  );

  const liveBadge =
    kbStats.rssCount > 0 || kbStats.githubCount > 0
      ? `kb(rss:${kbStats.rssCount},gh:${kbStats.githubCount})`
      : `kb(${kbChunks.length})`;

  const topSources = kbChunks
    .slice(0, 3)
    .map((c) => String(c?.title || c?.source || c?.id || '').trim())
    .filter(Boolean);

  sendSSE(res, 'stage', {
    step: 'retrieve',
    status: 'done',
    detail: liveBadge,
    docCount: kbChunks.length,
    sources: topSources,
    ms: Math.max(1, Date.now() - t0),
  });
  sendSSE(res, 'stage', {
    step: 'route',
    status: 'done',
    detail: slotResult.component || slotResult.action?.type || 'prose',
    model: modelTag,
    ms: Math.max(1, Date.now() - t0),
  });
  sendSSE(res, 'stage', {
    step: 'generate',
    status: 'running',
    model: modelTag,
  });

  const usedModel = await streamLiveLLM(
    prompt,
    history,
    kbChunks,
    slotResult,
    kbStats,
    lang,
    voiceMode,
    res
  );

  if (usedModel) {
    sendSSE(res, 'stage', {
      step: 'generate',
      status: 'done',
      model: usedModel,
      ms: Date.now() - t0,
    });
    sendSSE(res, 'tool', {
      name: `${usedModel} · ${liveBadge} · ${slotResult.tool}`,
      status: 'done',
      ms: Date.now() - t0,
    });
  } else {
    await wait(160);
    sendSSE(res, 'stage', {
      step: 'generate',
      status: 'done',
      model: 'local',
      ms: Date.now() - t0,
    });
    sendSSE(res, 'tool', {
      name: `${liveBadge} · ${slotResult.tool}`,
      status: 'done',
      ms: Date.now() - t0,
    });
    const chars = Array.from(slotResult.text);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      sendSSE(res, 'token', { delta: ch });
      const delay = /[，。：、！？]/.test(ch) ? 60 : 20;
      await wait(delay);
    }
  }

  if (slotResult.action) {
    sendSSE(res, 'action', slotResult.action);
  }

  if (slotResult.component) {
    sendSSE(res, 'ui', {
      component: slotResult.component,
      payload: slotResult.payload,
    });
  }

  // Emit smart slot metadata, suggested in-site route guides & follow-up prompt chips
  sendSSE(res, 'guide', {
    intent: slotResult.intent,
    slots: slotResult.slots,
    routeGuides: slotResult.routeGuides || [],
    followUps: slotResult.followUps || [],
    kbStats,
  });

  sendSSE(res, 'done', { ms: Date.now() - t0 });
  res.end();
}

export default handleAgentRequest;
