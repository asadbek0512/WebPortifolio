/** Device capability probing shared by every phone-tier 3D scene. */

export type QualityTier = 'low' | 'high';

/** Phones and small tablets. Tablets/desktop keep the existing desktop scenes. */
export const PHONE_QUERY = '(max-width: 767px)';

const LOW_MEMORY_GB = 4;
const LOW_CORES = 4;

interface NavigatorHints {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

/** Low-end: little RAM, few cores, or the user asked for less data. Client-only. */
export function detectQualityTier(): QualityTier {
  if (typeof navigator === 'undefined') return 'high';
  const hints = navigator as Navigator & NavigatorHints;
  const lowMemory = typeof hints.deviceMemory === 'number' && hints.deviceMemory <= LOW_MEMORY_GB;
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= LOW_CORES;
  const saveData = hints.connection?.saveData === true;
  return lowMemory || lowCores || saveData ? 'low' : 'high';
}

export function prefersReducedMotionNow(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isWebGlAvailable(): boolean {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
  } catch {
    return false;
  }
}
