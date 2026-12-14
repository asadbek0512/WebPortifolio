'use client';

import { useEffect, useState } from 'react';
import {
  SLOT_HANDOVER_MS,
  acquireCanvasSlot,
  releaseCanvasSlot,
  subscribeCanvasSlots,
} from '@/lib/canvasSlots';

/**
 * `true` while this scene owns a canvas slot. Pass `wanted=false` (offscreen, hidden, failed) to hand the
 * slot back; waiting scenes are retried whenever another scene releases one.
 */
export function useCanvasSlot(id: string, wanted: boolean, limit: number): boolean {
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    if (!wanted) return undefined;
    let timer: number | null = null;
    const attempt = (): void => {
      if (acquireCanvasSlot(id, limit)) setGranted(true);
    };
    attempt();
    const unsubscribe = subscribeCanvasSlots(() => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(attempt, SLOT_HANDOVER_MS);
    });
    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
      releaseCanvasSlot(id);
      setGranted(false);
    };
  }, [id, wanted, limit]);

  return wanted && granted;
}
