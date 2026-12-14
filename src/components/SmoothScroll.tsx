'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const LENIS_DURATION_S = 1.15;
const LENIS_WHEEL_MULTIPLIER = 0.95;
const MS_PER_SECOND = 1000;
const NAV_SCROLL_OFFSET_PX = 0;
const NAV_SCROLL_DURATION_S = 1.4;

let lenisInstance: Lenis | null = null;

/**
 * Freeze / release page scrolling (full-screen menu). Works with and without
 * Lenis; `overflow: hidden` on <html> also stops iOS rubber-banding behind the sheet.
 */
export function setScrollLocked(locked: boolean): void {
  const root = document.documentElement;
  if (locked) {
    lenisInstance?.stop();
    root.style.overflow = 'hidden';
  } else {
    root.style.removeProperty('overflow');
    lenisInstance?.start();
  }
}

/** Smooth-scroll to a selector or element; falls back to native scrolling. */
export function scrollToTarget(target: string | HTMLElement): void {
  if (lenisInstance) {
    lenisInstance.scrollTo(target, {
      offset: NAV_SCROLL_OFFSET_PX,
      duration: NAV_SCROLL_DURATION_S,
    });
    return;
  }
  const element = typeof target === 'string' ? document.querySelector(target) : target;
  element?.scrollIntoView({ behavior: 'smooth' });
}

export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    const lenis = new Lenis({
      duration: LENIS_DURATION_S,
      wheelMultiplier: LENIS_WHEEL_MULTIPLIER,
      smoothWheel: true,
      // touch keeps the browser's native momentum scrolling (iOS / Android feel)
      syncTouch: false,
    });
    lenisInstance = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number): void => {
      lenis.raf(time * MS_PER_SECOND);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisInstance = null;
    };
  }, []);

  return <>{children}</>;
}
