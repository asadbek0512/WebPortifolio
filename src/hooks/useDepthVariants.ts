'use client';

import { useMemo } from 'react';
import type { Variants } from 'framer-motion';
import { useIsPhone } from '@/hooks/useIsPhone';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const ITEM_DURATION_S = 0.9;
const PHONE_DURATION_S = 1.05;

const DESKTOP_RISE_PX = 28;
const DESKTOP_BLUR_PX = 8;
const PHONE_RISE_PX = 52;
const PHONE_TILT_DEG = 16;
const PHONE_BLUR_PX = 14;
const PHONE_START_SCALE = 0.94;
const PHONE_PERSPECTIVE_PX = 820;

/**
 * Reveal variants for a content block. Desktop: the original lift + blur.
 * Phones: a 3D perspective reveal (rotateX + translate + blur-to-sharp) that feels like the
 * card swings up out of the depth. `null` (before the first client effect) uses the desktop set.
 */
export function useDepthVariants(): Variants {
  const isPhone = useIsPhone();
  return useMemo<Variants>(
    () =>
      isPhone
        ? {
            hidden: {
              opacity: 0,
              y: PHONE_RISE_PX,
              rotateX: PHONE_TILT_DEG,
              scale: PHONE_START_SCALE,
              filter: `blur(${PHONE_BLUR_PX}px)`,
              transformPerspective: PHONE_PERSPECTIVE_PX,
            },
            visible: {
              opacity: 1,
              y: 0,
              rotateX: 0,
              scale: 1,
              filter: 'blur(0px)',
              transformPerspective: PHONE_PERSPECTIVE_PX,
              transition: { duration: PHONE_DURATION_S, ease: EASE_OUT_EXPO },
            },
          }
        : {
            hidden: { opacity: 0, y: DESKTOP_RISE_PX, filter: `blur(${DESKTOP_BLUR_PX}px)` },
            visible: {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              transition: { duration: ITEM_DURATION_S, ease: EASE_OUT_EXPO },
            },
          },
    [isPhone],
  );
}
