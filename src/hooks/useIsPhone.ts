'use client';

import { useMediaQuery } from '@/hooks/useMediaQuery';
import { PHONE_QUERY } from '@/lib/devicePerformance';

/** `null` until the first client effect, then whether the viewport is phone-sized. */
export function useIsPhone(): boolean | null {
  return useMediaQuery(PHONE_QUERY);
}
