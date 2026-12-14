'use client';

import { useEffect, useState } from 'react';

/**
 * Tracks a CSS media query. Returns `null` until the first client effect
 * (SSR / first paint) so callers can avoid hydration flashes.
 */
export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const sync = (): void => setMatches(mediaQuery.matches);
    sync();
    mediaQuery.addEventListener('change', sync);
    return () => mediaQuery.removeEventListener('change', sync);
  }, [query]);

  return matches;
}
