import { useEffect } from 'react';

/**
 * Lightweight Lenis-inspired damped inertia wheel scroller for desktop browsers.
 * - Preserves native touch scrolling on mobile/trackpad inertia cleanly.
 * - Automatically bypasses wheel events inside inner scrollables (Chat, Modals, 3D Stages, iframes).
 */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId = 0;
    let animating = false;

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const hasInnerScrollable = (target: EventTarget | null, deltaY: number): boolean => {
      let el = target instanceof HTMLElement ? target : null;
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.dataset.noSmoothScroll === 'true') return true;
        const style = window.getComputedStyle(el);
        const overflowY = style.overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          el.scrollHeight > el.clientHeight + 2
        ) {
          const atTop = el.scrollTop <= 0 && deltaY < 0;
          const atBottom =
            el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && deltaY > 0;
          if (!atTop && !atBottom) return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const tick = () => {
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.45) {
        currentY = targetY;
        window.scrollTo(0, currentY);
        animating = false;
        return;
      }
      currentY += diff * 0.11;
      window.scrollTo(0, currentY);
      rafId = window.requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const maxScroll = getMaxScroll();
      if (maxScroll <= 4) return;
      if (hasInnerScrollable(e.target, e.deltaY)) return;

      e.preventDefault();
      if (!animating) {
        currentY = window.scrollY;
        targetY = currentY;
      }
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      targetY = Math.max(0, Math.min(maxScroll, targetY + delta * 0.92));

      if (!animating) {
        animating = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const syncNativeScroll = () => {
      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', syncNativeScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', syncNativeScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);
}
