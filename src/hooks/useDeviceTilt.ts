'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { initTilt, readTilt, subscribeTilt } from '@/lib/deviceTilt';
import type { TiltPermission } from '@/lib/deviceTilt';

const getServerSnapshot = (): TiltPermission => 'unsupported';
const getSnapshot = (): TiltPermission => readTilt().permission;

/** Gyro permission state; initialises the store (auto-attaches on Android) once enabled. */
export function useTiltPermission(enabled: boolean): TiltPermission {
  useEffect(() => {
    if (enabled) initTilt();
  }, [enabled]);
  return useSyncExternalStore(subscribeTilt, getSnapshot, getServerSnapshot);
}
