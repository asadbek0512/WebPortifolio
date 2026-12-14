/** Low-level capability probes. The adaptive quality tier itself lives in `lib/perfTier.ts`. */

export { PHONE_QUERY } from '@/lib/perfTier';

export function prefersReducedMotionNow(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let webGlProbeResult: boolean | null = null;

/** Cached WebGL probe; the throw-away context is released right away (iOS caps live contexts). */
export function isWebGlAvailable(): boolean {
  if (webGlProbeResult !== null) return webGlProbeResult;
  try {
    const probe = document.createElement('canvas');
    const context = probe.getContext('webgl2') ?? probe.getContext('webgl');
    webGlProbeResult = Boolean(context);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webGlProbeResult = false;
  }
  return webGlProbeResult;
}
