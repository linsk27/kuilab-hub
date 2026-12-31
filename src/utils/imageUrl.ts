/**
 * Fast same-origin edge-cached image URL resolver + in-memory warm cache.
 * Routes slow overseas `gblog.kuilab.cn` / `linsk27.github.io` covers through our
 * same-origin Vercel `hkg1` CDN proxy (`/api/img`) so repeat & domestic mobile loads
 * reuse the primary HTTP/3 connection with 7-day edge caching.
 */

export const DEFAULT_WRITING_COVER = '/writing-default-cover.svg';

const PROXY_HOSTS = new Set(['gblog.kuilab.cn', 'linsk27.github.io']);

/** Tracks URLs already decoded in this browser session so layout switches render instantly (0ms flash) */
export const LOADED_IMAGE_URLS = new Set<string>([DEFAULT_WRITING_COVER]);

const PREFETCHED_URLS = new Set<string>();

export function toFastImageUrl(rawUrl?: string): string {
  const src = String(rawUrl || '').trim();
  if (!src) return '';
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) return src;
  try {
    const u = new URL(src);
    if (PROXY_HOSTS.has(u.hostname.toLowerCase())) {
      return `/api/img?u=${encodeURIComponent(u.href)}`;
    }
  } catch {
    // ignore malformed
  }
  return src;
}

export function resolveArticleCoverUrl(rawCover?: string): string {
  const src = String(rawCover || '').trim();
  if (!src || /default-category-cover/i.test(src)) {
    return DEFAULT_WRITING_COVER;
  }
  return toFastImageUrl(src);
}

export function markImageLoaded(url: string) {
  if (url) LOADED_IMAGE_URLS.add(url);
}

export function isImageAlreadyLoaded(url: string): boolean {
  return Boolean(url && LOADED_IMAGE_URLS.has(url));
}

/** Gently warms top covers in browser cache during idle time so opening Work feels instant */
export function prefetchCoverUrls(urls: string[], limit = 6) {
  if (typeof window === 'undefined') return;
  const targets = urls
    .map((u) => resolveArticleCoverUrl(u))
    .filter((u) => u && u !== DEFAULT_WRITING_COVER && !PREFETCHED_URLS.has(u))
    .slice(0, limit);

  if (!targets.length) return;

  const run = () => {
    targets.forEach((url) => {
      if (PREFETCHED_URLS.has(url)) return;
      PREFETCHED_URLS.add(url);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => markImageLoaded(url);
      img.src = url;
    });
  };

  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
    .requestIdleCallback;
  if (typeof ric === 'function') {
    ric(run, { timeout: 1500 });
  } else {
    window.setTimeout(run, 450);
  }
}
