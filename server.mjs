import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAgentRequest } from './api/agent.js';
import { handleGblogRequest } from './api/gblog.js';
import { handleGeoRequest } from './api/geo.js';
import { handleGithubRequest } from './api/github.js';
import { handleGuestbookRequest } from './api/guestbook.js';
import { handleImageProxyRequest } from './api/img.js';
import { handleSttRequest } from './api/stt.js';
import { handleTtsRequest } from './api/tts.js';
import { handleVisitsRequest } from './api/visits.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const START_TS = Date.now();

// Zero-dependency .env / .env.local loader for Alibaba Cloud lightweight server
function loadEnvFile(filename) {
  const full = path.join(__dirname, filename);
  if (!fs.existsSync(full)) return;
  const text = fs.readFileSync(full, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health') {
    const hasKey = Boolean((process.env.ZHIPU_API_KEY || process.env.LLM_API_KEY || '').trim());
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        ok: true,
        service: 'kui-core',
        uptimeSec: Math.floor((Date.now() - START_TS) / 1000),
        llmReady: hasKey,
        model: process.env.LLM_MODEL || 'glm-4.7-flash',
      })
    );
    return;
  }

  if (urlPath === '/api/agent') return handleAgentRequest(req, res);
  if (urlPath === '/api/gblog') return handleGblogRequest(req, res);
  if (urlPath === '/api/geo') return handleGeoRequest(req, res);
  if (urlPath === '/api/github') return handleGithubRequest(req, res);
  if (urlPath === '/api/guestbook') return handleGuestbookRequest(req, res);
  if (urlPath === '/api/img') return handleImageProxyRequest(req, res);
  if (urlPath === '/api/stt') return handleSttRequest(req, res);
  if (urlPath === '/api/tts') return handleTtsRequest(req, res);
  if (urlPath === '/api/visits') return handleVisitsRequest(req, res);

  // Static file serving from dist/ with SPA fallback
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  try {
    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    if (urlPath.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.statusCode = 503;
        res.end('Rebuilding assets, please refresh');
      } else {
        res.end();
      }
    });
    stream.pipe(res);
  } catch {
    res.statusCode = 500;
    res.end('Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  const hasKey = Boolean((process.env.ZHIPU_API_KEY || process.env.LLM_API_KEY || '').trim());
  console.log(
    `KUI CORE listening on http://${HOST}:${PORT} (LLM: ${
      hasKey ? process.env.LLM_MODEL || 'glm-4.7-flash' : 'local fallback'
    })`
  );
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
