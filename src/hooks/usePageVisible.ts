'use client';

import { useEffect, useState } from 'react';

/** `false` while the tab is hidden / the page is being hidden, so WebGL render loops can pause in the background. */
export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = (): void => setVisible(document.visibilityState !== 'hidden');
    const hide = (): void => setVisible(false);
    sync();
    document.addEventListener('visibilitychange', sync);
    // iOS / in-app browsers: backgrounding often only fires pagehide, never visibilitychange
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', sync);
    };
  }, []);

  return visible;
}
