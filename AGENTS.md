# Repository Guidelines

## Project Structure & Module Organization

This is a Vite and React 19 site with Vercel serverless endpoints:

- `src/` contains the browser application, pages, components, styles, and
  client-side stores. `src/main.jsx` is the browser entry.
- `api/` contains Vercel handlers. During local development, `vite.config.js`
  mounts the same handlers under `/api/*`.
- `public/` contains served assets and JSON content; `assets/` contains source
  artwork and audio files.
- `tests/` contains Node tests; `scripts/prerender.mjs` generates static HTML;
  `sql/` contains backend RPC definitions.
- `dist/` and `dist-ssr/` are generated output and must not be edited manually.

## Build, Test, and Development Commands

- `npm ci` installs the lockfile-defined dependencies.
- `npm run dev` starts Vite on `127.0.0.1` with local API shims.
- `npm test` runs the Node test suite.
- `npm run build` builds the browser bundle and SSR bundle, then prerenders HTML.
- `npm run preview` serves the production build locally.

## Coding Style & Naming Conventions

Use ES modules, two-space indentation, single quotes, and semicolons. Name React
components in `PascalCase`, functions and variables in `camelCase`, and CSS
files by page or feature, such as `work.css`. No formatter or linter is
configured; follow nearby code and keep diffs focused.

Preserve responsive, light/dark-theme, keyboard, and reduced-motion behavior
when changing UI. Keep API code server-side and reuse the existing proxy,
origin-check, timeout, and retry patterns.

## Testing Guidelines

Tests use `node:test` and `node:assert/strict` in `tests/*.test.mjs`. Add focused
regressions for changed behavior, especially storage recovery, sync state, API
validation, and upstream failures. Restore patched globals such as `fetch` and
`localStorage` after each test. No coverage threshold is currently enforced.

## Commit & Pull Request Guidelines

Recent history uses concise Chinese summaries describing the completed change,
for example `按链接数量适配首页卡片版式`. Use an imperative, specific summary
and keep unrelated edits separate. Pull requests should explain the behavior
change, list verification commands, link relevant issues, and include
screenshots for visible UI changes.

## Security & Configuration

Never commit `.env*`, credentials, `node_modules/`, generated builds, or local
test artifacts. Database access belongs in `api/`; do not expose private keys to
browser code. Preserve existing `WB_*` configuration fallbacks and origin
restrictions unless the change explicitly updates the security model.

## Agent Instructions

Inspect `git status` before editing because the worktree may contain user
changes. Do not overwrite or discard unrelated work. Update this guide whenever
scripts, deployment behavior, or repository structure changes.
