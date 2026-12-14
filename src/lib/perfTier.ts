/**
 * Central adaptive-quality store.
 *
 *  full    desktop / strong devices: the complete WebGL + glass experience
 *  lite    phones & tablets (default): ONE small WebGL canvas, transform/opacity-only motion
 *  minimal in-app browsers (Telegram, Instagram…), low-end / Save-Data / slow network / reduced motion:
 *          no WebGL, no blur / backdrop-filter, no grain, no gyro
 *
 * The tier is resolved on the client (URL override > user choice > auto-detect capped by the FPS guard)
 * and mirrored to `<html data-perf-tier>` so CSS can adapt before React renders anything.
 */

export type PerfTier = 'full' | 'lite' | 'minimal';
export type PerfPreference = PerfTier | 'auto';

export const PERF_TIERS: readonly PerfTier[] = ['full', 'lite', 'minimal'];
export const PERF_QUERY_PARAM = 'perf';
export const PERF_ATTRIBUTE = 'data-perf-tier';
export const PERF_PREFERENCE_KEY = 'perf-preference';
export const PERF_CAP_KEY = 'perf-tier-cap';

/** Phones and small tablets. */
export const PHONE_QUERY = '(max-width: 767px)';
const COARSE_POINTER_QUERY = '(pointer: coarse)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const DESKTOP_MIN_WIDTH_PX = 1024;

const VERY_LOW_MEMORY_GB = 2;
const LOW_MEMORY_GB = 4;
const VERY_LOW_CORES = 2;
const SLOW_DOWNLINK_MBPS = 1.5;
const SLOW_EFFECTIVE_TYPES: readonly string[] = ['slow-2g', '2g', '3g'];

/** UA tokens of in-app browsers / WebViews that kill heavy pages. */
export const IN_APP_UA_SOURCE =
  'Telegram|TelegramBot|Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\\/|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|Twitter|MicroMessenger|KAKAOTALK|NAVER\\(inapp|WhatsApp|; wv\\)';
const IN_APP_UA_PATTERN = new RegExp(IN_APP_UA_SOURCE, 'i');
const IOS_UA_PATTERN = /iPhone|iPad|iPod/i;
const SAFARI_TOKEN_PATTERN = /Safari\//;

interface NavigatorHints {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string; downlink?: number };
}

type Listener = () => void;

const listeners = new Set<Listener>();
/** Server / first-render value: light by default, upgraded on the client right after hydration. */
const SERVER_TIER: PerfTier = 'lite';

let initialised = false;
let currentTier: PerfTier = SERVER_TIER;
let autoTier: PerfTier = SERVER_TIER;
let capTier: PerfTier | null = null;
let preference: PerfPreference = 'auto';
let urlOverride: PerfTier | null = null;

function isPerfTier(value: unknown): value is PerfTier {
  return typeof value === 'string' && (PERF_TIERS as readonly string[]).includes(value);
}

function rank(tier: PerfTier): number {
  return PERF_TIERS.length - 1 - PERF_TIERS.indexOf(tier);
}

function lowerOf(a: PerfTier, b: PerfTier): PerfTier {
  return rank(a) <= rank(b) ? a : b;
}

function readStorage(storage: 'local' | 'session', key: string): string | null {
  try {
    return (storage === 'local' ? window.localStorage : window.sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage: 'local' | 'session', key: string, value: string | null): void {
  try {
    const target = storage === 'local' ? window.localStorage : window.sessionStorage;
    if (value === null) target.removeItem(key);
    else target.setItem(key, value);
  } catch {
    /* storage blocked (private mode / in-app) — the tier just won't persist */
  }
}

/** Telegram / Instagram / Facebook / TikTok… in-app browsers and generic Android WebViews. */
export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (IN_APP_UA_PATTERN.test(ua)) return true;
  // iOS WKWebView hosts omit the "Safari/" token that real Safari / Chrome-iOS send
  return IOS_UA_PATTERN.test(ua) && !SAFARI_TOKEN_PATTERN.test(ua);
}

function detectAutoTier(): PerfTier {
  const hints = navigator as Navigator & NavigatorHints;
  const connection = hints.connection;
  const phone = window.matchMedia(PHONE_QUERY).matches;
  const touchTablet =
    window.matchMedia(COARSE_POINTER_QUERY).matches && window.innerWidth < DESKTOP_MIN_WIDTH_PX;
  const handheld = phone || touchTablet;

  const memory = typeof hints.deviceMemory === 'number' ? hints.deviceMemory : null;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;
  const veryLow =
    (memory !== null && memory <= VERY_LOW_MEMORY_GB) || (cores !== null && cores <= VERY_LOW_CORES);
  const lowMemory = memory !== null && memory <= LOW_MEMORY_GB;

  const slowNetwork =
    connection?.saveData === true ||
    (typeof connection?.effectiveType === 'string' && SLOW_EFFECTIVE_TYPES.includes(connection.effectiveType)) ||
    (typeof connection?.downlink === 'number' && connection.downlink > 0 && connection.downlink < SLOW_DOWNLINK_MBPS);

  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return 'minimal';
  if (isInAppBrowser()) return 'minimal';
  if (handheld) return slowNetwork || veryLow ? 'minimal' : 'lite';
  if (slowNetwork || veryLow || lowMemory) return 'lite';
  return 'full';
}

function resolveTier(): PerfTier {
  if (urlOverride) return urlOverride;
  if (preference !== 'auto') return preference;
  return capTier ? lowerOf(autoTier, capTier) : autoTier;
}

function commit(): void {
  const next = resolveTier();
  if (typeof document !== 'undefined') document.documentElement.setAttribute(PERF_ATTRIBUTE, next);
  if (next === currentTier) return;
  currentTier = next;
  listeners.forEach((listener) => listener());
}

/** Idempotent client bootstrap; safe to call from any render / effect. */
export function initPerfTier(): void {
  if (initialised || typeof window === 'undefined') return;
  initialised = true;

  const queryValue = new URLSearchParams(window.location.search).get(PERF_QUERY_PARAM);
  urlOverride = isPerfTier(queryValue) ? queryValue : null;

  const storedPreference = readStorage('local', PERF_PREFERENCE_KEY);
  preference = storedPreference === 'auto' || isPerfTier(storedPreference) ? storedPreference : 'auto';

  const storedCap = readStorage('session', PERF_CAP_KEY);
  capTier = isPerfTier(storedCap) ? storedCap : null;

  autoTier = detectAutoTier();
  currentTier = resolveTier();
  document.documentElement.setAttribute(PERF_ATTRIBUTE, currentTier);
}

export function getPerfTier(): PerfTier {
  initPerfTier();
  return currentTier;
}

export function getServerPerfTier(): PerfTier {
  return SERVER_TIER;
}

export function subscribePerfTier(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPerfPreference(): PerfPreference {
  initPerfTier();
  return preference;
}

/** True while the tier is pinned (URL override or user choice) — the FPS guard stays out of the way. */
export function isPerfTierPinned(): boolean {
  initPerfTier();
  return urlOverride !== null || preference !== 'auto';
}

/** The user's explicit choice from the "Animations" control. Clears any automatic cap. */
export function setPerfPreference(next: PerfPreference): void {
  initPerfTier();
  preference = next;
  capTier = null;
  writeStorage('local', PERF_PREFERENCE_KEY, next === 'auto' ? null : next);
  writeStorage('session', PERF_CAP_KEY, null);
  commit();
  // the stored preference itself changed (even if the effective tier did not)
  listeners.forEach((listener) => listener());
}

/** Step down one tier for the rest of the session (FPS guard / context loss). Returns the new tier. */
export function downgradePerfTier(floor: PerfTier = 'minimal'): PerfTier {
  initPerfTier();
  if (isPerfTierPinned()) return currentTier;
  const index = PERF_TIERS.indexOf(currentTier);
  const next = PERF_TIERS[Math.min(index + 1, PERF_TIERS.indexOf(floor))];
  capTier = next;
  writeStorage('session', PERF_CAP_KEY, next);
  commit();
  return currentTier;
}

/** WebGL died (context lost / init failed): every canvas goes away for the session. */
export function reportWebGlFailure(): void {
  initPerfTier();
  if (isPerfTierPinned() && currentTier === 'minimal') return;
  capTier = 'minimal';
  writeStorage('session', PERF_CAP_KEY, 'minimal');
  if (urlOverride === null && preference === 'auto') commit();
}
