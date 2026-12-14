/**
 * Gyroscope store (module singleton). Normalised tilt in [-1, 1]:
 * x = left/right (gamma), y = forward/back (beta, relative to the neutral holding angle).
 * iOS needs a user-gesture permission request; Android Chrome starts listening right away.
 */

const MAX_GAMMA_DEG = 28;
const MAX_BETA_DEG = 28;
/** A phone is usually held ~45° from flat. */
const NEUTRAL_BETA_DEG = 45;
const SMOOTHING = 0.18;

export type TiltPermission = 'unsupported' | 'prompt' | 'granted' | 'denied';

interface OrientationEventCtor {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

type Listener = () => void;

const state = { x: 0, y: 0, active: false, permission: 'unsupported' as TiltPermission };
const listeners = new Set<Listener>();
let attached = false;

const clamp = (value: number): number => Math.max(-1, Math.min(1, value));

function emit(): void {
  listeners.forEach((listener) => listener());
}

function onOrientation(event: DeviceOrientationEvent): void {
  if (event.gamma === null || event.beta === null) return;
  const targetX = clamp(event.gamma / MAX_GAMMA_DEG);
  const targetY = clamp((event.beta - NEUTRAL_BETA_DEG) / MAX_BETA_DEG);
  state.x += (targetX - state.x) * SMOOTHING;
  state.y += (targetY - state.y) * SMOOTHING;
  if (!state.active) {
    state.active = true;
    emit();
  }
}

function attach(): void {
  if (attached) return;
  attached = true;
  window.addEventListener('deviceorientation', onOrientation, { passive: true });
}

function ctor(): OrientationEventCtor | null {
  if (typeof window === 'undefined' || typeof window.DeviceOrientationEvent === 'undefined') return null;
  return window.DeviceOrientationEvent as unknown as OrientationEventCtor;
}

/** Decide the initial permission state; auto-attaches where no prompt is required. */
export function initTilt(): TiltPermission {
  const previous = state.permission;
  const api = ctor();
  if (!api) {
    state.permission = 'unsupported';
  } else if (typeof api.requestPermission === 'function') {
    if (state.permission === 'unsupported') state.permission = 'prompt';
  } else {
    state.permission = 'granted';
    attach();
  }
  if (state.permission !== previous) emit();
  return state.permission;
}

/** Must be called from a user gesture on iOS. */
export async function requestTilt(): Promise<TiltPermission> {
  const api = ctor();
  if (!api) return 'unsupported';
  try {
    if (typeof api.requestPermission === 'function') {
      const result = await api.requestPermission();
      state.permission = result === 'granted' ? 'granted' : 'denied';
    } else {
      state.permission = 'granted';
    }
  } catch {
    state.permission = 'denied';
  }
  if (state.permission === 'granted') attach();
  emit();
  return state.permission;
}

/** Live read (no allocation) for render loops. */
export function readTilt(): Readonly<typeof state> {
  return state;
}

export function subscribeTilt(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
