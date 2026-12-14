'use client';

import { useSyncExternalStore } from 'react';
import { getPerfTier, getServerPerfTier, subscribePerfTier } from '@/lib/perfTier';
import type { PerfTier } from '@/lib/perfTier';

/** Current adaptive-quality tier (`full` / `lite` / `minimal`); re-renders when the FPS guard or the user changes it. */
export function usePerfTier(): PerfTier {
  return useSyncExternalStore(subscribePerfTier, getPerfTier, getServerPerfTier);
}
