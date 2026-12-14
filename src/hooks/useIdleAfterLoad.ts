'use client';

import { useEffect, useState } from 'react';

const IDLE_TIMEOUT_MS = 2000;
const FALLBACK_DELAY_MS = 300;

/**
 * `true` once the window has loaded and the browser is idle. Used to defer
 * heavy, purely decorative work (WebGL scenes) until after first paint and
 * hydration, so it never competes with the content that matters.
 */
export function useIdleAfterLoad(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;

    const schedule = (): void => {
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(() => setReady(true), { timeout: IDLE_TIMEOUT_MS });
      } else {
        timeoutHandle = window.setTimeout(() => setReady(true), FALLBACK_DELAY_MS);
      }
    };

    if (document.readyState === 'complete') {
      schedule();
    } else {
      window.addEventListener('load', schedule, { once: true });
    }

    return () => {
      window.removeEventListener('load', schedule);
      if (idleHandle !== null) window.cancelIdleCallback(idleHandle);
      if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
    };
  }, []);

  return ready;
}
