'use client';

import { useEffect } from 'react';
import { startFpsGuard } from '@/lib/fpsGuard';
import { initPerfTier } from '@/lib/perfTier';

/** Mount-once client runtime: resolves the quality tier and starts the FPS safety net. Renders nothing. */
export default function PerfRuntime() {
  useEffect(() => {
    initPerfTier();
    return startFpsGuard();
  }, []);
  return null;
}
