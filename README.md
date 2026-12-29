# KuiLab (`kui-core` · `kuilab.cn`)

AI-Native personal laboratory for **404_@林达 (Linda)** built with **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Framer Motion + cobe v2**.

## Architecture

- **Frontend (`src/`)**: Pure White / Deep Charcoal Gray monochrome multi-page SPA (`#/`, `#/sites`, `#/projects`, `#/writing`, `#/lab`, `#/about`) with 4-language support (`zh / en / ja / fr`), IP/VPN auto language detection, Adaptive Liquid-Glass Dynamic Island, frameless 3D morphing point cloud, persistent bottom-left 3D mechanical keyboard, persistent bottom-right frameless 3D globe language switcher, macOS magnification Dock, custom right-click menu, and `⌘K` Command Palette + UNIX Shell.
- **Zero-Dependency Production Backend (`server.mjs` + `api/` + `shared/`)**:
  - `POST /api/agent`: Real Zhipu BigModel (`glm-4-flash-250414` + automatic failover) streaming SSE grounded on 3-layer RAG (62 static Hugo KB chunks + live GBlog RSS + live GitHub `@linsk27`), structured slot routing, and 4-language replies.
  - `GET /api/geo`: Visitor IP & VPN geolocation to default language (`CF-IPCountry` / `X-Forwarded-For` / `X-Real-IP` + multi-provider fallback).
  - `GET/POST /api/guestbook`: Vector SVG freehand signature wall persisted to `data/guestbook.json`.
  - `GET /api/gblog`, `GET /api/github`, `GET /api/health`: Live RSS, GitHub telemetry, and health probe.

## Local Development

```bash
npm install
npm run sync-kb   # Refresh shared/kb-index.json from local Hugo GBlog
npm run dev       # http://127.0.0.1:5173
npm run build     # tsc --noEmit && vite build
npm run preview   # http://127.0.0.1:4173
npm run start     # Production server (default 127.0.0.1:3000)
```

## Alibaba Cloud Deployment

Because `server.mjs` uses **zero runtime npm dependencies** (pure Node.js 20+ built-ins serving `dist/`, `api/`, and `shared/`), deployment requires uploading only ~250 KB of build output — no `npm install` needed on the server!

```powershell
# First deploy (uploads .env.local + configures systemd & Nginx)
.\deploy\deploy.ps1 -Server root@<YOUR_SERVER_IP> -UploadEnv

# Subsequent releases
.\deploy\deploy.ps1 -Server root@<YOUR_SERVER_IP>
```

Enable HTTPS on the server after DNS points to it:

```bash
certbot --nginx -d kuilab.cn -d www.kuilab.cn
```
