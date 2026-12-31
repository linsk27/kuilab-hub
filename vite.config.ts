import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleAgentRequest } from './api/agent.js';
import { handleGblogRequest } from './api/gblog.js';
import { handleGeoRequest } from './api/geo.js';
import { handleGithubRequest } from './api/github.js';
import { handleGuestbookRequest } from './api/guestbook.js';
import { handleImageProxyRequest } from './api/img.js';
import { handleSttRequest } from './api/stt.js';
import { handleTtsRequest } from './api/tts.js';
import { handleVisitsRequest } from './api/visits.js';

function localApiPlugin() {
  return {
    name: 'kui-core-local-api',
    configureServer(server) {
      server.middlewares.use('/api/agent', (req, res) => handleAgentRequest(req, res));
      server.middlewares.use('/api/gblog', (req, res) => handleGblogRequest(req, res));
      server.middlewares.use('/api/geo', (req, res) => handleGeoRequest(req, res));
      server.middlewares.use('/api/github', (req, res) => handleGithubRequest(req, res));
      server.middlewares.use('/api/guestbook', (req, res) => handleGuestbookRequest(req, res));
      server.middlewares.use('/api/img', (req, res) => handleImageProxyRequest(req, res));
      server.middlewares.use('/api/stt', (req, res) => handleSttRequest(req, res));
      server.middlewares.use('/api/tts', (req, res) => handleTtsRequest(req, res));
      server.middlewares.use('/api/visits', (req, res) => handleVisitsRequest(req, res));
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/agent', (req, res) => handleAgentRequest(req, res));
      server.middlewares.use('/api/gblog', (req, res) => handleGblogRequest(req, res));
      server.middlewares.use('/api/geo', (req, res) => handleGeoRequest(req, res));
      server.middlewares.use('/api/github', (req, res) => handleGithubRequest(req, res));
      server.middlewares.use('/api/guestbook', (req, res) => handleGuestbookRequest(req, res));
      server.middlewares.use('/api/img', (req, res) => handleImageProxyRequest(req, res));
      server.middlewares.use('/api/stt', (req, res) => handleSttRequest(req, res));
      server.middlewares.use('/api/tts', (req, res) => handleTtsRequest(req, res));
      server.middlewares.use('/api/visits', (req, res) => handleVisitsRequest(req, res));
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load .env and .env.local into process.env so local /api/agent reads ZHIPU_API_KEY
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of [
    'ZHIPU_API_KEY',
    'LLM_API_KEY',
    'LLM_BASE_URL',
    'LLM_MODEL',
    'LLM_FALLBACK_MODELS',
    'SILICONFLOW_API_KEY',
    'GROQ_API_KEY',
    'ZHIPU_STT_ENABLED',
    'ENABLE_VOICE_API',
  ]) {
    if (env[key] && !process.env[key]) {
      process.env[key] = env[key];
    }
  }

  return {
    plugins: [react(), tailwindcss(), localApiPlugin()],
    build: {
      target: 'es2022',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('three')) return 'three-vendor';
            if (id.includes('framer-motion')) return 'motion';
            if (id.includes('cobe')) return 'globe';
            if (id.includes('lucide-react')) return 'icons';
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
          },
        },
      },
    },
  };
});
